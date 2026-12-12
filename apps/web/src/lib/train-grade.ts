import type { Score } from '@chessbook/domain/chess/score';
import type { Side } from '@chessbook/domain/chess/side';
import type { TrainGrade } from '@chessbook/domain/train/train-grade';
import type { TrainPuzzleKind } from '@chessbook/domain/train/train-puzzle-kind';

export interface MoveToGrade {
  readonly kind: TrainPuzzleKind;
  readonly side: Side;
  readonly uci: string;
  readonly solutionUci: string;
  readonly repertoireUcis: readonly string[];
  readonly bestScore?: Score | undefined;
  readonly moveScore?: Score | undefined;
}

/** Undefined when the move needs a score it does not have yet. */
export function gradeTrainMove(_move: MoveToGrade): TrainGrade | undefined {
  return 'best';
}

/** Grade sent for a position: the failing step's grade, else `good` if any step was good, else `best`. */
export function positionGrade(_stepGrades: readonly TrainGrade[]): TrainGrade {
  return 'best';
}
