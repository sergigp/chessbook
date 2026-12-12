import type { TrainGrade } from '@chessbook/domain/train/train-grade';
import type { TrainOverview } from '@chessbook/domain/train/train-overview';
import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';

export function analysisProgress({ analysedGames, totalGames }: TrainOverview): string {
  return analysedGames < totalGames
    ? `Analysed ${analysedGames}/${totalGames} games`
    : `All ${totalGames} recent games analysed`;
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
