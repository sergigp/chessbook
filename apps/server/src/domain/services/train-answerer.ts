import type { TrainAnswer } from '@chessbook/domain/train/train-answer';
import type { TrainAnswerResult } from '@chessbook/domain/train/train-answer-result';
import { Result } from 'better-result';
import type { IllegalPosition } from '../explorer/errors';

export interface TrainAnswerer {
  answer(answer: TrainAnswer): Promise<Result<TrainAnswerResult, IllegalPosition>>;
}

export function createTrainAnswerer(): TrainAnswerer {
  return { answer: async () => Result.ok({ streak: 0, dueAt: new Date(0).toISOString() }) };
}
