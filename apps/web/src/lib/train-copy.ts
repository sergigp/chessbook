import type { Score } from '@chessbook/domain/chess/score';
import { formatScore } from './engine-score';
import { formatGameDate } from './game-review-rows';
import { playUci } from '@chessbook/domain/chess/position';
import type { TrainGrade } from '@chessbook/domain/train/train-grade';
import type { TrainOverview } from '@chessbook/domain/train/train-overview';
import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';

const GRADE_LABELS: Readonly<Record<TrainGrade, string>> = {
  best: 'Best',
  good: 'Good',
  inaccuracy: 'Inaccuracy',
  mistake: 'Mistake',
};

export function analysisProgress({ analysedGames, totalGames }: TrainOverview): string {
  return analysedGames < totalGames
    ? `Analysed ${analysedGames}/${totalGames} games`
    : `All ${totalGames} recent games analysed`;
}

export function gradeLabel(grade: TrainGrade): string {
  return GRADE_LABELS[grade];
}

/** The move to find at the position: `Best move: Nf3`, or my repertoire's for opening positions. */
export function bestMoveLabel({ id, kind, solution }: TrainPuzzle): string {
  const uci = solution[0] ?? '';
  const san = playUci(id, uci)?.san ?? uci;
  return `${kind === 'opening' ? 'Your repertoire' : 'Best move'}: ${san}`;
}

/** `In the game you played Bxe5 vs rival (1490) · Nov 28 · blitz` */
export function playedInGame({ playedSan, game }: TrainPuzzle, now: Date): string {
  const rating = game.opponentRating === undefined ? '' : ` (${game.opponentRating})`;
  const when = formatGameDate(game.playedAt, now);
  return `In the game you played ${playedSan} vs ${game.opponentName}${rating} · ${when} · ${game.timeClass}`;
}

/** `Your move Ke2: -2.00 · Best Nf3: +0.50`; `–` for an unknown score. */
export function mistakeScoresLabel(
  moveSan: string,
  moveScore: Score | undefined,
  bestSan: string,
  bestScore: Score | undefined,
): string {
  const move = formatScore(moveScore ?? {});
  const best = formatScore(bestScore ?? {});
  return `Your move ${moveSan}: ${move} · Best ${bestSan}: ${best}`;
}
