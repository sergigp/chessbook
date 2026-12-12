import type { Score } from '@chessbook/domain/chess/score';
import type { Side } from '@chessbook/domain/chess/side';
import { isSolved, type TrainGrade } from '@chessbook/domain/train/train-grade';
import { BEST_MOVE_MAX_LOSS, GOOD_MOVE_MAX_LOSS, INACCURACY_MAX_LOSS } from '@chessbook/domain/train/train-thresholds';
import { winChance } from '@chessbook/domain/train/win-chance';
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
export function gradeTrainMove(move: MoveToGrade): TrainGrade | undefined {
  if (move.kind === 'opening') return move.repertoireUcis.includes(move.uci) ? 'best' : 'mistake';
  if (move.uci === move.solutionUci) return 'best';
  const { bestScore, moveScore, side } = move;
  if (!bestScore || !moveScore) return undefined;
  return gradeOfLoss(winChance(bestScore, side) - winChance(moveScore, side));
}

/** Grade sent for a position: the failing step's grade, else `good` if any step was good, else `best`. */
export function positionGrade(stepGrades: readonly TrainGrade[]): TrainGrade {
  return stepGrades.find((grade) => !isSolved(grade)) ?? (stepGrades.includes('good') ? 'good' : 'best');
}

function gradeOfLoss(loss: number): TrainGrade {
  if (loss < BEST_MOVE_MAX_LOSS) return 'best';
  if (loss < GOOD_MOVE_MAX_LOSS) return 'good';
  return loss < INACCURACY_MAX_LOSS ? 'inaccuracy' : 'mistake';
}
