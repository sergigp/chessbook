import type { TrainSession } from '@chessbook/domain/train/train-session';

export interface TrainSessionStarter {
  start(): Promise<TrainSession>;
}

export function createTrainSessionStarter(): TrainSessionStarter {
  return { start: async () => ({ streak: 0, puzzles: [] }) };
}
