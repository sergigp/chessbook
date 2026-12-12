import type { TrainGrade } from '@chessbook/domain/train/train-grade';
import type { TrainOverview } from '@chessbook/domain/train/train-overview';
import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';

export function analysisProgress(_overview: TrainOverview): string {
  return '';
}

export function gradeLabel(_grade: TrainGrade): string {
  return '';
}

export function bestMoveLabel(_puzzle: TrainPuzzle): string {
  return '';
}

export function playedInGame(_puzzle: TrainPuzzle, _now: Date): string {
  return '';
}
