import type { TrainCatalog } from '../train/train-catalog';

export interface TrainCatalogLoader {
  /** Loads the recent games of my usernames, their scores, lines and repertoire moves into a catalog. */
  load(): Promise<TrainCatalog>;
}

export function createTrainCatalogLoader(): TrainCatalogLoader {
  return { load: async () => ({ totalGames: 0, analysedGames: 0, work: [], positions: [] }) };
}
