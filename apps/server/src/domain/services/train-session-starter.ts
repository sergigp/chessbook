import type { TrainSession } from '@chessbook/domain/train/train-session';
import type { EvaluationRepository } from '../../infrastructure/repositories/sqlite-evaluation-repository';
import type { TrainAnswerLogRepository } from '../../infrastructure/repositories/sqlite-train-answer-log-repository';
import type { TrainCardRepository } from '../../infrastructure/repositories/sqlite-train-card-repository';
import type { Clock } from '../../infrastructure/shared/clock';
import type { RandomSource } from '../practice/practice-engine';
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
      return { streak: 0, puzzles: planned.flatMap(toTrainPuzzle) };
    },
  };
}
