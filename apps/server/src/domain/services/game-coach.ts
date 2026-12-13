import { Result } from 'better-result';
import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { CoachAvailability } from '@chessbook/domain/games/coach-availability';
import type { CoachTextStatus } from '@chessbook/domain/games/coach-text-status';
import type { AnalysisSummary } from '../analysis/analysis-summary';
import { ANALYSIS_VERSION, backlogSince } from '../analysis/analysis-version';
import { speedOf } from '../analysis/classification';
import { needsWork } from '../analysis/needs-work';
import { askCoach } from '../coach/ask-coach';
import type { CoachGame } from '../coach/coach-game';
import type { CoachTextSummary } from '../coach/coach-text-summary';
import { coachUnavailable, type CoachFailure, type CoachUnavailable } from '../coach/errors';
import { COACH_PROMPT_VERSION, mistakePrompt, summaryPrompt } from '../coach/prompts';
import type { StoredCoachText } from '../coach/stored-coach-text';
import { worstFirst } from '../coach/worst-first';
import { GameNotFound } from '../games/errors';
import { isMyGame, type Game } from '../games/game';
import type { GameId } from '../games/game-id';
import { mainLineOf, positionAfter, type MainLine } from '../games/game-plies';
import type { GameSummary } from '../games/game-summary';
import { clockControlOf } from '../pgn/pgn-clocks';
import { settingsOrDefaults } from '../settings/stored-settings';
import type { Job, JobSource } from '../shared/background-job';
import type { CoachModel } from '../../infrastructure/repositories/claude-cli-coach-model';
import type { CoachTextRepository } from '../../infrastructure/repositories/sqlite-coach-text-repository';
import type { GameAnalysisRepository } from '../../infrastructure/repositories/sqlite-game-analysis-repository';
import type { GameRepository } from '../../infrastructure/repositories/sqlite-game-repository';
import type { SettingsRepository } from '../../infrastructure/repositories/sqlite-settings-repository';
import type { OpeningBook } from '../../infrastructure/repositories/tsv-opening-book';
import type { Clock } from '../../infrastructure/shared/clock';

/** Mistakes and blunders explained by themselves after a game is analysed (worst first). */
const AUTO_EXPLANATIONS = 5;
/** How long the coach waits after the usage limit is reached. */
const LIMIT_PAUSE_MS = 30 * 60_000;
/** Explanations get the chat's timeout; summaries the model's longer default. */
const EXPLANATION_TIMEOUT_MS = 120_000;
/** How long a coach availability check is trusted. */
const AVAILABILITY_TTL_MS = 60_000;

/** One explanation of a flagged move (by its 0-based ply) as shown with the game's analysis. */
export interface CoachExplanationView {
  readonly ply: number;
  readonly status: CoachTextStatus;
  readonly text?: string | undefined;
  readonly error?: string | undefined;
}

/** What the coach wrote about a game, as shown with its analysis. */
export interface GameCoachView {
  readonly availability: CoachAvailability;
  /** of the summary; `unavailable` when the coach cannot write and no summary is stored */
  readonly status: CoachTextStatus | 'unavailable';
  readonly summary?: string | undefined;
  /** why the summary failed */
  readonly error?: string | undefined;
  readonly explanations: readonly CoachExplanationView[];
}

export interface GameCoachDeps {
  readonly games: GameRepository;
  readonly analyses: GameAnalysisRepository;
  readonly texts: CoachTextRepository;
  readonly model: CoachModel;
  readonly settings: SettingsRepository;
  readonly openingBook: OpeningBook;
  readonly clock: Clock;
  /** wakes the background worker */
  readonly kick: () => void;
}

export interface GameCoachService {
  /** Coach jobs for the background worker: requested texts first, then recent games newest first. */
  readonly jobs: JobSource;
  availability(): Promise<CoachAvailability>;
  /** The coach part of a game's analysis. */
  read(gameId: GameId): Promise<GameCoachView>;
  /** Writes the summary (or the explanation at `ply`) first; `force` writes a stored one again. */
  request(
    gameId: GameId,
    options: { readonly force?: boolean | undefined; readonly ply?: number | undefined },
  ): Promise<Result<void, GameNotFound | CoachUnavailable>>;
  /** What the coach is told about an analysed game, read from its main line (`mainLineOf(game.pgn)`). */
  coachGame(game: Game, analysis: GameAnalysisResult, line: MainLine): CoachGame;
}

export function createGameCoach(deps: GameCoachDeps): GameCoachService {
  const cache: { availability?: CoachAvailability; checkedAt?: number; pausedUntil?: number } = {};
  const nowIso = () => deps.clock.now().toISOString();

  const availability = async (): Promise<CoachAvailability> => {
    if (!settingsOrDefaults(await deps.settings.get()).aiCoach) return 'off';
    const now = deps.clock.now().getTime();
    if (cache.availability && cache.checkedAt !== undefined && now - cache.checkedAt < AVAILABILITY_TTL_MS) {
      return cache.availability;
    }
    cache.availability = await deps.model.status();
    cache.checkedAt = now;
    return cache.availability;
  };

  const coachGame = (game: Game, analysis: GameAnalysisResult, { plies, headers }: MainLine): CoachGame => {
    return {
      white: game.white,
      black: game.black,
      result: game.result,
      mySide: game.mySide,
      opening: deps.openingBook.nameAlong(plies.map((ply) => ply.epdAfter))?.name,
      speed: speedOf(game.timeClass),
      control: clockControlOf(headers.get('TimeControl')),
      termination: headers.get('Termination'),
      analysis,
    };
  };

  const loadBacklog = async (): Promise<Backlog> => {
    const settings = settingsOrDefaults(await deps.settings.get());
    const now = deps.clock.now().getTime();
    const analysed = new Map(
      (await deps.analyses.summaries())
        .filter((summary) => summary.version === ANALYSIS_VERSION && summary.status === 'done')
        .map((summary) => [summary.gameId, summary]),
    );
    const texts = await deps.texts.summaries();
    const games = (await deps.games.summaries())
      .filter((game) => isMyGame(game, settings) && analysed.has(game.id))
      .toSorted((a, b) => b.playedAt.localeCompare(a.playedAt) || b.id.localeCompare(a.id));
    return {
      now,
      games,
      gamesById: new Map(games.map((game) => [game.id, game])),
      analysed,
      texts: indexTexts(texts, now),
    };
  };

  const analysisOf = async (gameId: GameId) => (await deps.analyses.find(gameId))?.result;

  /** A game with its analysis, to write about. */
  const loadAnalysed = async (gameId: GameId): Promise<Pick<Wanted, 'game' | 'analysis'> | undefined> => {
    const analysis = await analysisOf(gameId);
    const game = analysis && (await deps.games.findById(gameId));
    return game && analysis ? { game, analysis } : undefined;
  };

  /** The earliest requested text still to write of an analysed game of mine. */
  const firstRequested = (backlog: Backlog): Promise<Wanted | undefined> =>
    firstDefined(requestedTexts(backlog), async (text) => {
      const analysed = backlog.gamesById.has(text.gameId) ? await loadAnalysed(text.gameId) : undefined;
      return analysed && { ...analysed, ply: text.ply, requestedAt: text.requestedAt };
    });

  /** The summary or worst mistakes still to write of the newest recent (or requested) game. */
  const firstAutomatic = (backlog: Backlog): Promise<Wanted | undefined> =>
    firstDefined(
      backlog.games.filter((game) => wantsAutomaticTexts(backlog, game)),
      async (game) => {
        const analysed = await loadAnalysed(game.id);
        if (!analysed) return undefined;
        const plies = automaticPlies(analysed.analysis);
        const index = plies.findIndex((ply) =>
          needsWriting(backlog.texts.byKey.get(textKey(game.id, ply)), backlog.now),
        );
        return index >= 0 ? { ...analysed, ply: plies[index] } : undefined;
      },
    );

  const nextWanted = async (): Promise<Wanted | undefined> => {
    const backlog = await loadBacklog();
    return (await firstRequested(backlog)) ?? (await firstAutomatic(backlog));
  };

  const saveText = (wanted: Wanted, outcome: TextOutcome) =>
    deps.texts.saveText({
      gameId: wanted.game.id,
      ply: wanted.ply,
      promptVersion: COACH_PROMPT_VERSION,
      requestedAt: wanted.requestedAt,
      ...outcome,
      updatedAt: nowIso(),
    });

  const promptOf = ({ game, analysis }: Wanted, flag: FlaggedMove | undefined): string => {
    const line = mainLineOf(game.pgn);
    const coach = coachGame(game, analysis, line);
    return flag ? mistakePrompt(coach, flag, positionAfter(line.plies, flag.ply)) : summaryPrompt(coach);
  };

  /** What a failed answer leaves stored; a missing or signed-out CLI or the usage limit pause the coach instead. */
  const failureOutcome = (error: CoachFailure): TextOutcome => {
    switch (error._tag) {
      case 'CoachMissing':
      case 'CoachSignedOut':
        // not this text's fault: wait for the coach to be available again
        cache.availability = undefined;
        return { status: 'pending', error: error.message };
      case 'CoachLimitReached':
        // the next texts would hit the same limit: wait, and write this one later
        cache.pausedUntil = deps.clock.now().getTime() + LIMIT_PAUSE_MS;
        return { status: 'pending', error: error.message };
      case 'CoachTimeout':
      case 'CoachFailed':
        return { status: 'failed', error: error.message };
      default: {
        const never: never = error;
        return never;
      }
    }
  };

  const write = async (wanted: Wanted): Promise<void> => {
    const flag = wanted.analysis.flagged.find((candidate) => candidate.ply === wanted.ply);
    if (wanted.ply !== undefined && !flag) {
      await saveText(wanted, { status: 'failed', error: 'Not one of your flagged moves' });
      return;
    }
    await saveText(wanted, { status: 'writing' });
    const options = flag ? { timeoutMs: EXPLANATION_TIMEOUT_MS } : undefined;
    const answer = await askCoach(deps.model.complete(promptOf(wanted, flag), options));
    await saveText(
      wanted,
      answer.isOk()
        ? { status: 'done', text: answer.value.text, model: answer.value.model }
        : failureOutcome(answer.error),
    );
  };

  const nextJob = async (): Promise<Job | undefined> => {
    if (cache.pausedUntil !== undefined && deps.clock.now().getTime() < cache.pausedUntil) return undefined;
    if ((await availability()) !== 'available') return undefined;
    const wanted = await nextWanted();
    if (!wanted) return undefined;
    return {
      label: `coach ${wanted.game.id} ${wanted.ply === undefined ? 'summary' : `ply ${wanted.ply}`}`,
      run: () => write(wanted),
    };
  };

  const findGame = async (gameId: GameId): Promise<Result<Game, GameNotFound>> => {
    const game = await deps.games.findById(gameId);
    return game ? Result.ok(game) : Result.err(new GameNotFound({ gameId, message: `Game ${gameId} not found` }));
  };

  const ensureAvailable = async (): Promise<Result<void, CoachUnavailable>> => {
    const available = await availability();
    return available === 'available' ? Result.ok(undefined) : Result.err(coachUnavailable(available));
  };

  /** Whether a current text of `gameId` at `ply` is written. */
  const isWritten = async (gameId: GameId, ply: number | undefined): Promise<boolean> => {
    const stored = (await deps.texts.texts(gameId)).find((text) => text.ply === ply);
    return stored?.status === 'done' && stored.promptVersion === COACH_PROMPT_VERSION;
  };

  const queueText = async (gameId: GameId, ply: number | undefined) => {
    const now = nowIso();
    await deps.texts.saveText({
      gameId,
      ply,
      status: 'pending',
      promptVersion: COACH_PROMPT_VERSION,
      requestedAt: now,
      updatedAt: now,
    });
  };

  return {
    jobs: { next: nextJob },
    availability,
    read: async (gameId) => {
      const texts = (await deps.texts.texts(gameId)).filter(isShown);
      const summary = texts.find((text) => text.ply === undefined);
      const available = await availability();
      return {
        availability: available,
        status: summaryStatus(summary, available),
        ...(summary?.text && { summary: summary.text }),
        ...(summary?.error && summary.status === 'failed' && { error: summary.error }),
        explanations: texts.flatMap(explanationOf),
      };
    },
    request: (gameId, { force, ply }) =>
      Result.gen(async function* () {
        yield* await findGame(gameId);
        yield* await ensureAvailable();
        if (force || !(await isWritten(gameId, ply))) await queueText(gameId, ply);
        deps.kick();
        return Result.ok(undefined);
      }),
    coachGame,
  };
}

interface Wanted {
  readonly game: Game;
  readonly analysis: GameAnalysisResult;
  /** undefined: the summary */
  readonly ply: number | undefined;
  readonly requestedAt?: string | undefined;
}

/** What a write leaves stored besides the text's identity. */
type TextOutcome = Pick<StoredCoachText, 'status' | 'text' | 'model' | 'error'>;

/** The stored coach texts indexed for the background queue. */
interface TextIndex {
  readonly all: readonly CoachTextSummary[];
  /** by {@link textKey} */
  readonly byKey: ReadonlyMap<string, CoachTextSummary>;
  /** explanations written by themselves (not requested) and settled, per game */
  readonly settledAutomatic: ReadonlyMap<GameId, number>;
}

/** What the coach queue looks at, read once per look for work. */
interface Backlog {
  readonly now: number;
  /** my analysed games, newest first */
  readonly games: readonly GameSummary[];
  readonly gamesById: ReadonlyMap<GameId, GameSummary>;
  readonly analysed: ReadonlyMap<GameId, AnalysisSummary>;
  readonly texts: TextIndex;
}

function textKey(gameId: GameId, ply: number | undefined): string {
  return `${gameId}|${ply ?? 's'}`;
}

function needsWriting(stored: CoachTextSummary | undefined, now: number): boolean {
  return needsWork(stored?.promptVersion === COACH_PROMPT_VERSION ? stored : undefined, now);
}

function indexTexts(texts: readonly CoachTextSummary[], now: number): TextIndex {
  return {
    all: texts,
    byKey: new Map(texts.map((text) => [textKey(text.gameId, text.ply), text])),
    settledAutomatic: texts
      .filter((text) => text.ply !== undefined && text.requestedAt === undefined && !needsWriting(text, now))
      .reduce((counts, text) => counts.set(text.gameId, (counts.get(text.gameId) ?? 0) + 1), new Map<GameId, number>()),
  };
}

function requestedTexts(backlog: Backlog): CoachTextSummary[] {
  return backlog.texts.all
    .filter((text) => text.requestedAt !== undefined && needsWriting(text, backlog.now))
    .toSorted((a, b) => (a.requestedAt ?? '').localeCompare(b.requestedAt ?? ''));
}

/**
 * Whether a game is recent (or its analysis requested) and lacks its summary or some of its worst mistakes:
 * explanations written by themselves are always of mistakes and blunders; requested ones may be inaccuracies.
 */
function wantsAutomaticTexts(backlog: Backlog, game: GameSummary): boolean {
  const summary = backlog.analysed.get(game.id);
  if (new Date(game.playedAt).getTime() < backlogSince(backlog.now) && summary?.requestedAt === undefined) {
    return false;
  }
  const counts = summary?.counts?.[game.mySide];
  const serious = Math.min(AUTO_EXPLANATIONS, (counts?.blunders ?? 0) + (counts?.mistakes ?? 0));
  const settled = backlog.texts.settledAutomatic.get(game.id) ?? 0;
  return needsWriting(backlog.texts.byKey.get(textKey(game.id, undefined)), backlog.now) || settled < serious;
}

/** The summary (undefined) and the worst mistakes and blunders, in the order they are written. */
function automaticPlies(analysis: GameAnalysisResult): (number | undefined)[] {
  return [
    undefined,
    ...worstFirst(analysis.flagged)
      .filter(isSerious)
      .slice(0, AUTO_EXPLANATIONS)
      .map((flag) => flag.ply),
  ];
}

function isSerious(flag: FlaggedMove): boolean {
  return flag.classification === 'mistake' || flag.classification === 'blunder';
}

/** Texts of the current prompt version, and written ones of older versions. */
function isShown(text: StoredCoachText): boolean {
  return text.promptVersion === COACH_PROMPT_VERSION || text.status === 'done';
}

function summaryStatus(summary: StoredCoachText | undefined, available: CoachAvailability): GameCoachView['status'] {
  if (summary?.status === 'done') return 'done';
  if (available !== 'available') return 'unavailable';
  return summary?.status ?? 'pending';
}

function explanationOf(text: StoredCoachText): CoachExplanationView[] {
  if (text.ply === undefined) return [];
  return [
    {
      ply: text.ply,
      status: text.status,
      ...(text.text && { text: text.text }),
      ...(text.error && { error: text.error }),
    },
  ];
}

/** The first defined result of `find` over `items`, called one at a time and no further once found. */
async function firstDefined<T, R>(
  items: readonly T[],
  find: (item: T) => Promise<R | undefined>,
): Promise<R | undefined> {
  return items.reduce<Promise<R | undefined>>(
    async (found, item) => (await found) ?? find(item),
    Promise.resolve(undefined),
  );
}
