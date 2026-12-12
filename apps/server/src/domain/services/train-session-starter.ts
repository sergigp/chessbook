import type { Epd } from '@chessbook/domain/chess/epd';
import { legalUcis, playUci, type PlayedMove } from '@chessbook/domain/chess/position';
import type { Evaluation } from '@chessbook/domain/explorer/evaluation';
import type { ScoredMove } from '@chessbook/domain/train/scored-move';
import type { TrainSession } from '@chessbook/domain/train/train-session';
import type { EvaluationRepository } from '../../infrastructure/repositories/sqlite-evaluation-repository';
import type { TrainAnswerLogRepository } from '../../infrastructure/repositories/sqlite-train-answer-log-repository';
import type { TrainCardRepository } from '../../infrastructure/repositories/sqlite-train-card-repository';
import type { Clock } from '../../infrastructure/shared/clock';
import type { RandomSource } from '../practice/practice-engine';
import { trainStreak } from '../train/train-answer-log';
import { pgnEvals } from '../pgn/pgn-evals';
import { terminalScore, toScore } from '../train/position-scores';
import type { TrainPosition } from '../train/train-catalog';
import { toTrainPuzzle } from '../train/train-puzzle-content';
import { planTrainSession } from '../train/train-session-plan';
import type { TrainCatalogLoader } from './train-catalog-loader';

export interface TrainSessionStarterDeps {
  readonly catalog: TrainCatalogLoader;
  readonly cards: TrainCardRepository;
  readonly logs: TrainAnswerLogRepository;
  readonly evaluations: EvaluationRepository;
  readonly clock: Clock;
  readonly random: RandomSource;
}

export interface TrainSessionStarter {
  start(): Promise<TrainSession>;
}

export function createTrainSessionStarter(deps: TrainSessionStarterDeps): TrainSessionStarter {
  return {
    start: async () => {
      const { positions } = await deps.catalog.load();
      const cards = new Map((await deps.cards.list()).map((card) => [card.epd, card]));
      const planned = planTrainSession(positions, cards, deps.clock.now(), deps.random);
      const known = await knownMoves(deps.evaluations, planned);
      return {
        streak: trainStreak(await deps.logs.list()),
        puzzles: planned.flatMap((position) => toTrainPuzzle(position, known.get(position) ?? [])),
      };
    },
  };
}

/** The moves of each position whose resulting position is scored. */
async function knownMoves(
  repository: EvaluationRepository,
  positions: readonly TrainPosition[],
): Promise<ReadonlyMap<TrainPosition, ScoredMove[]>> {
  const moves = positions.map((position) => ({
    position,
    played: legalUcis(position.candidate.epd).flatMap((uci) => playUci(position.candidate.epd, uci) ?? []),
  }));
  const evaluations = await repository.findMany(moves.flatMap(({ played }) => played.map((move) => move.epdAfter)));
  return new Map(moves.map(({ position, played }) => [position, scoredMoves(position, played, evaluations)]));
}

/** Stored evaluation, else the annotation of the move I played, else the rules for a finished position. */
function scoredMoves(
  { candidate, game, plies }: TrainPosition,
  moves: readonly PlayedMove[],
  evaluations: ReadonlyMap<Epd, Evaluation>,
): ScoredMove[] {
  const annotation = pgnEvals(game.pgn).get(candidate.ply + 1);
  return moves.flatMap((move) => {
    const evaluation = evaluations.get(move.epdAfter);
    const score =
      (evaluation && toScore(evaluation)) ??
      (move.uci === plies[candidate.ply]?.uci ? annotation : undefined) ??
      terminalScore(move.epdAfter);
    return score ? [{ uci: move.uci, score }] : [];
  });
}
