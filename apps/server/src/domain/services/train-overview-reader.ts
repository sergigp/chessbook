import type { TrainOverview } from '@chessbook/domain/train/train-overview';
import type { TrainCatalogLoader } from './train-catalog-loader';

export interface TrainOverviewReader {
  read(): Promise<TrainOverview>;
}

export function createTrainOverviewReader(catalog: TrainCatalogLoader): TrainOverviewReader {
  return {
    read: async () => {
      const { totalGames, analysedGames } = await catalog.load();
      return { totalGames, analysedGames, duePuzzles: 0, streak: 0, work: [] };
    },
  };
}
