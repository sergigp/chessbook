import { Result } from 'better-result';
import type { AnalysisListSummary } from '@chessbook/domain/games/analysis-list-summary';
import type { AnalysisStatus } from '@chessbook/domain/games/analysis-status';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { CoachAvailability } from '@chessbook/domain/games/coach-availability';
import { analysisQueue } from '../analysis/analysis-queue';
import type { AnalysisSummary } from '../analysis/analysis-summary';
import { ANALYSIS_VERSION, backlogSince } from '../analysis/analysis-version';
import { thresholdsBySide } from '../analysis/classification';
import { withOpponentClassifications } from '../analysis/opponent-classification';
import { GameNotFound } from '../games/errors';
import { isMyGame, type Game } from '../games/game';
import type { GameId } from '../games/game-id';
import type { GameSummary } from '../games/game-summary';
import { settingsOrDefaults } from '../settings/stored-settings';
import type { Job, JobSource } from '../shared/background-job';
import type { GameAnalyser } from './game-analyser';
import type { GameCoachService, GameCoachView } from './game-coach';
import type { EngineKind } from '../../infrastructure/repositories/uci-analysis-engine';
import type { GameAnalysisRepository } from '../../infrastructure/repositories/sqlite-game-analysis-repository';
import type { GameRepository } from '../../infrastructure/repositories/sqlite-game-repository';
import type { SettingsRepository } from '../../infrastructure/repositories/sqlite-settings-repository';
import type { Clock } from '../../infrastructure/shared/clock';

/** A game's analysis and, once it is done, the coach's texts about it. */
export interface GameAnalysisView {
  readonly status: AnalysisStatus | 'none';
  /** of the current version */
  readonly result?: GameAnalysisResult | undefined;
  readonly coach?: GameCoachView | undefined;
}

/** The background analysis: its engine, the games waiting, the one analysed now and whether the coach can write. */
export interface AnalysisQueueStatus {
  readonly engine: EngineKind;
  readonly queued: number;
  readonly current?: GameId | undefined;
  readonly coach: CoachAvailability;
}

export interface GameAnalysisServiceDeps {
  readonly games: GameRepository;
  readonly analyses: GameAnalysisRepository;
  readonly analyser: GameAnalyser;
  readonly coach: Pick<GameCoachService, 'read' | 'availability'>;
  readonly settings: SettingsRepository;
  readonly clock: Clock;
  readonly engineKind: EngineKind;
  /** wakes the background worker */
  readonly kick: () => void;
  /** the running background job */
  readonly currentJob: () => Job | undefined;
}

export interface GameAnalysisService {
  /** Analysis jobs for the background worker, requested games first. */
  readonly jobs: JobSource;
  read(gameId: GameId): Promise<Result<GameAnalysisView, GameNotFound>>;
  /** Moves the game to the front of the queue; `force` redoes a finished analysis. */
  request(gameId: GameId, force: boolean): Promise<Result<void, GameNotFound>>;
  /** List summaries of the given games (absent: no analysis expected). */
  listSummaries(games: readonly Game[]): Promise<ReadonlyMap<GameId, AnalysisListSummary>>;
  status(): Promise<AnalysisQueueStatus>;
}

export function createGameAnalysisService(deps: GameAnalysisServiceDeps): GameAnalysisService {
  const queue = async (): Promise<GameId[]> => {
    const settings = settingsOrDefaults(await deps.settings.get());
    const games = (await deps.games.summaries()).filter((game) => isMyGame(game, settings));
    return analysisQueue(games, await summaryMap(deps.analyses), deps.clock.now());
  };

  const statusOf = (game: GameSummary, summary: AnalysisSummary | undefined): AnalysisStatus | undefined => {
    if (summary?.version === ANALYSIS_VERSION) return summary.status;
    if (summary?.requestedAt !== undefined) return 'queued';
    const since = backlogSince(deps.clock.now().getTime());
    return new Date(game.playedAt).getTime() >= since ? 'queued' : undefined;
  };

  return {
    jobs: {
      next: async () => {
        const [gameId] = await queue();
        if (gameId === undefined) return undefined;
        return {
          label: `analyse ${gameId}`,
          analysing: gameId,
          run: async () => {
            await deps.analyser.analyse(gameId);
          },
        };
      },
    },
    read: (gameId) =>
      Result.gen(async function* () {
        const game = yield* await findGame(deps.games, gameId);
        const stored = await deps.analyses.find(gameId);
        const status: GameAnalysisView['status'] = statusOf(game, stored) ?? 'none';
        const current = stored?.version === ANALYSIS_VERSION ? stored.result : undefined;
        const settings = settingsOrDefaults(await deps.settings.get());
        const opponent = game.mySide === 'white' ? 'black' : 'white';
        const result =
          current && withOpponentClassifications(current, opponent, thresholdsBySide(game, settings)[opponent]);
        // the coach writes about finished analyses only
        const coach = status === 'done' ? await deps.coach.read(gameId) : undefined;
        return Result.ok({ status, result, coach });
      }),
    request: async (gameId, force) => {
      const game = await deps.games.findById(gameId);
      if (!game) return Result.err(notFound(gameId));
      const stored = await deps.analyses.find(gameId);
      const finished = stored?.version === ANALYSIS_VERSION && stored.status === 'done';
      if (!finished || force) {
        const now = deps.clock.now().toISOString();
        await deps.analyses.save({
          gameId,
          version: ANALYSIS_VERSION,
          status: 'queued',
          requestedAt: now,
          updatedAt: now,
        });
      }
      deps.kick();
      return Result.ok(undefined);
    },
    listSummaries: async (games) => {
      const summaries = await summaryMap(deps.analyses);
      return new Map(
        games.flatMap((game) => {
          const summary = summaries.get(game.id);
          const status = statusOf(game, summary);
          if (!status) return [];
          return [[game.id, listSummary(game, status, summary)] as const];
        }),
      );
    },
    status: async () => {
      const current = deps.currentJob()?.analysing;
      const queued = (await queue()).filter((id) => id !== current).length;
      return { engine: deps.engineKind, queued, current, coach: await deps.coach.availability() };
    },
  };
}

async function findGame(games: GameRepository, gameId: GameId): Promise<Result<Game, GameNotFound>> {
  const game = await games.findById(gameId);
  return game ? Result.ok(game) : Result.err(notFound(gameId));
}

function notFound(gameId: GameId): GameNotFound {
  return new GameNotFound({ gameId, message: `Game ${gameId} not found` });
}

async function summaryMap(analyses: GameAnalysisRepository): Promise<ReadonlyMap<GameId, AnalysisSummary>> {
  return new Map((await analyses.summaries()).map((summary) => [summary.gameId, summary]));
}

function listSummary(
  game: GameSummary,
  status: AnalysisStatus,
  summary: AnalysisSummary | undefined,
): AnalysisListSummary {
  if (status !== 'done' || !summary?.accuracy || !summary.counts) return { status };
  const opponent = game.mySide === 'white' ? 'black' : 'white';
  return {
    status,
    accuracy: summary.accuracy[game.mySide],
    opponentAccuracy: summary.accuracy[opponent],
    ...summary.counts[game.mySide],
  };
}
