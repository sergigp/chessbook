import type { KindResult } from './train-session-summary';
import type { PipState } from './train-session-progress';
import type { Score } from '@chessbook/domain/chess/score';
import { formatScore } from './engine-score';
import { formatGameDate } from './game-labels';
import { playUci } from '@chessbook/domain/chess/position';
import type { TrainGrade } from '@chessbook/domain/train/train-grade';
import type { TrainOverview } from '@chessbook/domain/train/train-overview';
import type { TrainPuzzleKind } from '@chessbook/domain/train/train-puzzle-kind';
import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';

const GRADE_LABELS: Readonly<Record<TrainGrade, string>> = {
  best: 'Best',
  good: 'Good',
  inaccuracy: 'Inaccuracy',
  mistake: 'Mistake',
};

const PIP_LABELS: Readonly<Record<PipState, string>> = {
  todo: 'to do',
  current: 'current',
  solved: 'solved',
  failed: 'failed',
};

const KIND_LABELS: Readonly<Record<TrainPuzzleKind, string>> = {
  blunder: 'Blunders',
  'missed-chance': 'Missed chances',
  ordinary: 'Ordinary',
  opening: 'Opening',
};

export function analysisProgress({ analysedGames, totalGames }: TrainOverview): string {
  return analysedGames < totalGames
    ? `Analysed ${analysedGames}/${totalGames} games`
    : `All ${totalGames} recent games analysed`;
}

export function gradeLabel(grade: TrainGrade): string {
  return GRADE_LABELS[grade];
}

/** `Position 3: solved`, for the pip of the position at `index` */
export function pipLabel(index: number, state: PipState): string {
  return `Position ${index + 1}: ${PIP_LABELS[state]}`;
}

/** `Blunders 2/3`, `Missed chances 1/1`, `Ordinary 0/2`, `Opening 2/2` */
export function kindResultLabel({ kind, solved, total }: KindResult): string {
  return `${KIND_LABELS[kind]} ${solved}/${total}`;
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
