import type { TrainAnswer } from '@chessbook/domain/train/train-answer';
import { TrainAnswerResult } from '@chessbook/domain/train/train-answer-result';
import type { TrainLine } from '@chessbook/domain/train/train-line';
import { TrainOverview } from '@chessbook/domain/train/train-overview';
import { TrainSession } from '@chessbook/domain/train/train-session';
import { client, empty, parsed } from './http';

export function getTrainOverview(): Promise<TrainOverview> {
  return parsed(client.api.train.overview.$get(), TrainOverview);
}

export function startTrainSession(): Promise<TrainSession> {
  return parsed(client.api.train.sessions.$post(), TrainSession);
}

export function answerTrainPuzzle(answer: TrainAnswer): Promise<TrainAnswerResult> {
  return parsed(client.api.train.answers.$post({ json: answer }), TrainAnswerResult);
}

/** Stores the solution of a position found by the browser engine. */
export function recordTrainLine(line: TrainLine): Promise<void> {
  return empty(client.api.train.lines.$post({ json: line }));
}
