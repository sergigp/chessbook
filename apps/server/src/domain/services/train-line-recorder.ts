import type { TrainLine } from '@chessbook/domain/train/train-line';
import { Result } from 'better-result';
import type { IllegalMove, IllegalPosition } from '../explorer/errors';

export interface TrainLineRecorder {
  /** Stores the line for the normalised position, moves in standard UCI, replacing any earlier one. */
  record(line: TrainLine): Promise<Result<void, IllegalPosition | IllegalMove>>;
}

export function createTrainLineRecorder(): TrainLineRecorder {
  return { record: async () => Result.ok(undefined) };
}
