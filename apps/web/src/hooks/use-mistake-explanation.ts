import type { Uci } from '@chessbook/domain/chess/uci';
import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';
import type { TrainState } from '../lib/train-reducer';

export interface MistakeExplanation {
  /** `Your move Ke2: -2.00 · Best Nf3: +0.50` */
  readonly scores: string;
  /** true until both searches ended (false without the engine) */
  readonly searching: boolean;
  readonly reason?: string;
  /** my move then the engine's line, for the analysis board */
  readonly refutationMoves?: readonly Uci[];
  /** `2…d5 3.exd5 Qxd5` */
  readonly refutationText?: string;
}

/** Undefined unless the position ended failed and is not an opening position. */
export function useMistakeExplanation(puzzle: TrainPuzzle, state: TrainState): MistakeExplanation | undefined {
  return undefined;
}
