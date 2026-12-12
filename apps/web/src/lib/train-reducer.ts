import type { TrainGrade } from '@chessbook/domain/train/train-grade';
import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';

export type TrainPhase = 'context' | 'awaiting' | 'checking' | 'replying' | 'finished';

export interface TrainState {
  readonly index: number;
  readonly phase: TrainPhase;
  /** which move of mine is asked, from 0 */
  readonly step: number;
  /** moves played from the puzzle position */
  readonly moves: readonly string[];
  readonly stepGrades: readonly TrainGrade[];
  readonly solved: number;
}

export type TrainEvent =
  | { readonly type: 'contextShown' }
  | { readonly type: 'moved'; readonly uci: string; readonly grade: TrainGrade | undefined }
  | { readonly type: 'checked'; readonly grade: TrainGrade }
  | { readonly type: 'uncheckable' }
  | { readonly type: 'replied' }
  | { readonly type: 'next' };

export function trainReducer(_puzzles: readonly TrainPuzzle[]): (state: TrainState, event: TrainEvent) => TrainState {
  return (state) => state;
}
