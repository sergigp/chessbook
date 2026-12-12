import type { TrainOverview } from '@chessbook/domain/train/train-overview';
import type { TrainAnswerLogRepository } from '../../infrastructure/repositories/sqlite-train-answer-log-repository';
import type { TrainCardRepository } from '../../infrastructure/repositories/sqlite-train-card-repository';
import type { Clock } from '../../infrastructure/shared/clock';
import { trainStreak } from '../train/train-answer-log';
import { isTrainDue } from '../train/train-session-plan';
import type { TrainCatalogLoader } from './train-catalog-loader';

export interface TrainOverviewReaderDeps {
  readonly catalog: TrainCatalogLoader;
  readonly cards: TrainCardRepository;
  readonly logs: TrainAnswerLogRepository;
  readonly clock: Clock;
}

export interface TrainOverviewReader {
  read(): Promise<TrainOverview>;
}

export function createTrainOverviewReader({
  catalog,
  cards,
  logs,
  clock,
}: TrainOverviewReaderDeps): TrainOverviewReader {
  return {
    read: async () => {
      const { totalGames, analysedGames, work, positions } = await catalog.load();
      const byEpd = new Map((await cards.list()).map((card) => [card.epd, card]));
      const due = positions.filter(({ candidate }) => isTrainDue(byEpd.get(candidate.epd), clock.now()));
      return {
        totalGames,
        analysedGames,
        duePuzzles: due.length,
        streak: trainStreak(await logs.list()),
        work: [...work],
      };
    },
  };
}
