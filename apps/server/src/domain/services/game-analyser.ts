import { Result } from 'better-result';
import { epdToFen, type Epd } from '@chessbook/domain/chess/epd';
import { gameEnd } from '@chessbook/domain/chess/game-end';
import { playUci, sideToMove, toStandardUci, type PlayedMove } from '@chessbook/domain/chess/position';
import type { Side } from '@chessbook/domain/chess/side';
import type { Score } from '@chessbook/domain/chess/score';
import { Uci } from '@chessbook/domain/chess/uci';
import type { AnalysedMove } from '@chessbook/domain/games/analysed-move';
import type { ErrorCounts } from '@chessbook/domain/games/error-counts';
import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { PositionScore } from '@chessbook/domain/games/position-score';
import { isFlagged, type MoveClassification } from '@chessbook/domain/games/move-classification';
import type { Evaluation } from '@chessbook/domain/explorer/evaluation';
import type { Settings } from '@chessbook/domain/settings/settings';
import { moveAccuracy, sideAccuracy } from '../analysis/accuracy';
import { ANALYSIS_VERSION } from '../analysis/analysis-version';
import { classify, skillElo, speedOf, thresholdsFor, type Thresholds } from '../analysis/classification';
import type { EngineAnalysis, EngineLine } from '../analysis/engine-analysis';
import { EngineFailure } from '../analysis/errors';
import { mistakeFacts } from '../analysis/mistake-facts';
import { round1 } from '@chessbook/domain/games/round1';
import type { StoredAnalysis } from '../analysis/stored-analysis';
import { moveClock } from '../analysis/move-clock';
import { whiteScore } from '../analysis/white-score';
import { winPercent } from '../analysis/win-percent';
import { replacesEvaluation } from '../explorer/evaluation-precedence';
import { GameNotFound } from '../games/errors';
import type { Game } from '../games/game';
import type { GameId } from '../games/game-id';
import { pliesOf } from '../games/game-plies';
import { pgnClockControl, pgnClocks } from '../pgn/pgn-clocks';
import { settingsOrDefaults } from '../settings/stored-settings';
import type { AnalyseOptions, AnalysisEngine } from '../../infrastructure/repositories/uci-analysis-engine';
import type { EvaluationRepository } from '../../infrastructure/repositories/sqlite-evaluation-repository';
import type { GameAnalysisRepository } from '../../infrastructure/repositories/sqlite-game-analysis-repository';
import type { GameRepository } from '../../infrastructure/repositories/sqlite-game-repository';
import type { SettingsRepository } from '../../infrastructure/repositories/sqlite-settings-repository';
import type { Clock } from '../../infrastructure/shared/clock';

/** Lines of the search explaining a flagged move. */
const FACTS_MULTI_PV = 3;
const PV_PLIES = 12;

export interface GameAnalyserDeps {
  readonly games: GameRepository;
  readonly analyses: GameAnalysisRepository;
  /** where the searched positions are kept for the builder (`local` evaluations) */
  readonly evaluations: EvaluationRepository;
  readonly engine: AnalysisEngine;
  readonly settings: SettingsRepository;
  readonly clock: Clock;
  /** sweep depth */
  readonly depth: number;
}

export interface GameAnalyser {
  /** Sweeps the game with the engine and stores the result (or the failure). */
  analyse(gameId: GameId): Promise<Result<StoredAnalysis, GameNotFound | EngineFailure>>;
}

export function createGameAnalyser(deps: GameAnalyserDeps): GameAnalyser {
  const now = () => deps.clock.now().toISOString();
  const store = async (analysis: StoredAnalysis) => {
    await deps.analyses.save(analysis);
    return analysis;
  };
  return {
    analyse: async (gameId) => {
      const game = await deps.games.findById(gameId);
      if (!game) return Result.err(new GameNotFound({ gameId, message: `Game ${gameId} not found` }));
      // keep the request: it is what queues (and coaches) a game outside the backlog window
      const requestedAt = (await deps.analyses.find(gameId))?.requestedAt;
      const base = { gameId, version: ANALYSIS_VERSION, ...(requestedAt && { requestedAt }) };
      await store({ ...base, status: 'analysing', updatedAt: now() });
      const settings = settingsOrDefaults(await deps.settings.get());
      const result = await analyseGame(deps, game, settings).catch((error: unknown) =>
        Result.err(new EngineFailure({ message: error instanceof Error ? error.message : String(error) })),
      );
      if (result.isErr()) {
        await store({ ...base, status: 'failed', updatedAt: now(), error: result.error.message });
        return Result.err(result.error);
      }
      return Result.ok(await store({ ...base, status: 'done', updatedAt: now(), result: result.value }));
    },
  };
}

/** Engine verdict on a position, side to move's view; `line` absent when the game is over there. */
interface Sweep {
  readonly epd: Epd;
  readonly win: number;
  readonly score: Score;
  readonly line?: EngineLine | undefined;
}

interface MoveVerdict {
  /** the mover's win % before (best available) and after the move */
  readonly winBefore: number;
  readonly winAfter: number;
  readonly classification: MoveClassification;
  readonly accuracy: number;
}

async function analyseGame(
  deps: GameAnalyserDeps,
  game: Game,
  settings: Settings,
): Promise<Result<GameAnalysisResult, EngineFailure>> {
  const plies = pliesOf(game.pgn);
  const searches = { ...deps, engine: startingNewGame(deps.engine) };
  return Result.gen(async function* () {
    const sweeps = yield* await inSequence([...plies.map((ply) => ply.epdBefore), ...finalPosition(plies)], (epd) =>
      sweepPosition(searches, epd),
    );
    const thresholds = thresholdsBySide(game, settings);
    const verdicts = plies.map((ply, index) =>
      moveVerdict(ply, sweeps[index], sweeps[index + 1], thresholds[ply.side]),
    );
    const flagged = yield* await flagMyMoves(searches, game, plies, verdicts, sweeps);
    return Result.ok({
      depth: deps.depth,
      engine: deps.engine.kind,
      accuracy: { white: accuracyOf(plies, verdicts, 'white'), black: accuracyOf(plies, verdicts, 'black') },
      counts: { white: countsOf(plies, verdicts, 'white'), black: countsOf(plies, verdicts, 'black') },
      positions: sweeps.map(positionScore),
      moves: analysedMoves(game, plies, verdicts),
      flagged,
    });
  });
}

/** Explains each of my moves classified as an inaccuracy or worse. */
function flagMyMoves(
  deps: GameAnalyserDeps,
  game: Game,
  plies: readonly PlayedMove[],
  verdicts: readonly MoveVerdict[],
  sweeps: readonly Sweep[],
): Promise<Result<FlaggedMove[], EngineFailure>> {
  const mine = plies.flatMap((ply, index) => {
    const verdict = verdicts[index];
    if (ply.side !== game.mySide || !verdict || !isFlaggedClassification(verdict.classification)) return [];
    return [{ ply, index, verdict, classification: verdict.classification }];
  });
  return inSequence(mine, ({ ply, index, verdict, classification }) =>
    flaggedMove(deps, ply, index, { ...verdict, classification }, sweeps[index + 1]),
  );
}

/** Every move, with my moves' classification, accuracy and clock. */
function analysedMoves(game: Game, plies: readonly PlayedMove[], verdicts: readonly MoveVerdict[]): AnalysedMove[] {
  const clocks = pgnClocks(game.pgn);
  const control = pgnClockControl(game.pgn);
  return plies.map((ply, index) => {
    const verdict = verdicts[index];
    if (ply.side !== game.mySide || !verdict) return { san: ply.san, uci: ply.uci };
    return {
      san: ply.san,
      uci: ply.uci,
      classification: verdict.classification,
      accuracy: verdict.accuracy,
      ...moveClock(clocks, index, control),
    };
  });
}

function sideVerdicts(plies: readonly PlayedMove[], verdicts: readonly MoveVerdict[], side: Side): MoveVerdict[] {
  return verdicts.filter((_, index) => plies[index]?.side === side);
}

function accuracyOf(plies: readonly PlayedMove[], verdicts: readonly MoveVerdict[], side: Side): number {
  return sideAccuracy(sideVerdicts(plies, verdicts, side).map((verdict) => verdict.accuracy));
}

/** Runs `step` over `items` one at a time, stopping at the first error. */
async function inSequence<T, R, E>(
  items: readonly T[],
  step: (item: T) => Promise<Result<R, E>>,
): Promise<Result<R[], E>> {
  return items.reduce<Promise<Result<R[], E>>>(
    async (previous, item) => {
      const done = await previous;
      if (done.isErr()) return done;
      const next = await step(item);
      return next.isErr() ? Result.err(next.error) : Result.ok([...done.value, next.value]);
    },
    Promise.resolve(Result.ok([])),
  );
}

function finalPosition(plies: readonly PlayedMove[]): Epd[] {
  const last = plies.at(-1);
  return last ? [last.epdAfter] : [];
}

async function sweepPosition(deps: GameAnalyserDeps, epd: Epd): Promise<Result<Sweep, EngineFailure>> {
  const end = gameEnd(epd);
  // the side to move is the one mated
  if (end === 'checkmate') return Result.ok({ epd, win: 0, score: { mate: 0 } });
  if (end === 'draw') return Result.ok({ epd, win: 50, score: { cp: 0 } });
  const analysis = await search(deps.engine, epd, { depth: deps.depth });
  if (analysis.isErr()) return Result.err(analysis.error);
  const line = analysis.value.lines[0];
  if (!line) return Result.err(new EngineFailure({ message: `no engine line for ${epd}` }));
  await keepEvaluation(deps.evaluations, epd, line, analysis.value.depth);
  return Result.ok({ epd, win: winPercent(line.score), score: line.score, line });
}

/** Stores the search as a `local` evaluation unless a preferred one is stored (`replacesEvaluation`). */
async function keepEvaluation(evaluations: EvaluationRepository, epd: Epd, line: EngineLine, depth: number) {
  const score = whiteScore(line.score, sideToMove(epd));
  const best = line.pv[0] === undefined ? undefined : toStandardUci(epd, line.pv[0]);
  const evaluation: Evaluation = {
    ...('cp' in score ? { cp: score.cp } : { mate: score.mate }),
    depth,
    ...(best && { bestUci: best }),
    source: 'local',
  };
  if (replacesEvaluation(evaluation, await evaluations.find(epd))) await evaluations.save(epd, evaluation);
}

function moveVerdict(
  ply: PlayedMove,
  before: Sweep | undefined,
  after: Sweep | undefined,
  thresholds: Thresholds,
): MoveVerdict {
  const winBefore = before?.win ?? 50;
  const winAfter = 100 - (after?.win ?? 50);
  const best = before?.line?.pv[0];
  const isBest = best !== undefined && toStandardUci(ply.epdBefore, best) === ply.uci;
  return {
    winBefore,
    winAfter,
    classification: classify(winBefore, winAfter, isBest, thresholds),
    accuracy: moveAccuracy(winBefore, winAfter),
  };
}

async function flaggedMove(
  deps: GameAnalyserDeps,
  ply: PlayedMove,
  index: number,
  verdict: MoveVerdict & { readonly classification: FlaggedMove['classification'] },
  after: Sweep | undefined,
): Promise<Result<FlaggedMove, EngineFailure>> {
  const before = await search(deps.engine, ply.epdBefore, { depth: deps.depth, multiPv: FACTS_MULTI_PV });
  if (before.isErr()) return Result.err(before.error);
  const bestUci = before.value.lines[0]?.pv[0];
  const best = bestUci === undefined ? undefined : playUci(ply.epdBefore, bestUci);
  return Result.ok({
    ply: index,
    side: ply.side,
    san: ply.san,
    uci: ply.uci,
    classification: verdict.classification,
    winBefore: round1(verdict.winBefore),
    winAfter: round1(verdict.winAfter),
    bestSan: best?.san ?? ply.san,
    bestUci: best?.uci ?? ply.uci,
    facts: mistakeFacts({
      side: ply.side,
      epd: ply.epdBefore,
      moveUci: ply.uci,
      before: before.value,
      after: after?.line,
    }),
  });
}

/** The engine with its first search marked as a new game's, so the game's results don't depend on earlier searches. */
function startingNewGame(engine: AnalysisEngine): AnalysisEngine {
  let started = false;
  return {
    ...engine,
    analyse: (fen, options) => {
      const newGame = !started;
      started = true;
      return engine.analyse(fen, newGame ? { ...options, newGame } : options);
    },
  };
}

/** The engine's search of `epd`; an engine that cannot start, exits or does not answer in time fails the analysis. */
async function search(
  engine: AnalysisEngine,
  epd: Epd,
  options: AnalyseOptions,
): Promise<Result<EngineAnalysis, EngineFailure>> {
  try {
    return Result.ok(await engine.analyse(epdToFen(epd), options));
  } catch (error) {
    return Result.err(new EngineFailure({ message: error instanceof Error ? error.message : String(error) }));
  }
}

function thresholdsBySide(game: Game, settings: Settings): Readonly<Record<Side, Thresholds>> {
  const speed = speedOf(game.timeClass);
  const rating = (side: Side) => (side === 'white' ? game.whiteRating : game.blackRating);
  const of = (side: Side) => thresholdsFor(skillElo(game.source, rating(side), settings), speed);
  return { white: of('white'), black: of('black') };
}

function countsOf(plies: readonly PlayedMove[], verdicts: readonly MoveVerdict[], side: Side): ErrorCounts {
  const mine = sideVerdicts(plies, verdicts, side);
  const count = (classification: MoveClassification) =>
    mine.filter((verdict) => verdict.classification === classification).length;
  return { blunders: count('blunder'), mistakes: count('mistake'), inaccuracies: count('inaccuracy') };
}

function positionScore(sweep: Sweep): PositionScore {
  const toMove = sideToMove(sweep.epd);
  const winWhite = round1(toMove === 'white' ? sweep.win : 100 - sweep.win);
  const best = sweep.line?.pv[0];
  return {
    score: whiteScore(sweep.score, toMove),
    winWhite,
    ...(best !== undefined && { bestUci: toStandardUci(sweep.epd, best) ?? Uci.parse(best) }),
    ...(sweep.line && { pv: sweep.line.pv.slice(0, PV_PLIES).map((uci) => Uci.parse(uci)) }),
  };
}

function isFlaggedClassification(classification: MoveClassification): classification is FlaggedMove['classification'] {
  return isFlagged(classification);
}
