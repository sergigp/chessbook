import { playUci } from '@chessbook/domain/chess/position';
import type { TrainGrade } from '@chessbook/domain/train/train-grade';
import type { TrainOverview } from '@chessbook/domain/train/train-overview';
import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';

export function analysisProgress({ analysedGames, totalGames }: TrainOverview): string {
  return analysedGames < totalGames
    ? `Analysed ${analysedGames}/${totalGames} games`
    : `All ${totalGames} recent games analysed`;
}

const GRADE_LABELS: Readonly<Record<TrainGrade, string>> = {
  best: 'Best',
  good: 'Good',
  inaccuracy: 'Inaccuracy',
  mistake: 'Mistake',
};

export function gradeLabel(grade: TrainGrade): string {
  return GRADE_LABELS[grade];
}

/** The move to find at the position: `Best move: Nf3`, or my repertoire's for opening positions. */
export function bestMoveLabel({ id, kind, solution }: TrainPuzzle): string {
  const uci = solution[0] ?? '';
  const san = playUci(id, uci)?.san ?? uci;
  return `${kind === 'opening' ? 'Your repertoire' : 'Best move'}: ${san}`;
}

export function playedInGame(_puzzle: TrainPuzzle, _now: Date): string {
  return '';
}
