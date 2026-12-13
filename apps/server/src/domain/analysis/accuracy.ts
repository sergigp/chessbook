import { round1 } from '@chessbook/domain/games/round1';

/** Accuracy (0–100, rounded to 0.1) of a move that lowered its player's win % from `winBefore` to `winAfter` (Lichess). */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  const drop = Math.max(0, winBefore - winAfter);
  return round1(Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669)));
}

/** Mean of a side's move accuracies, 100 without moves, rounded to 0.1. */
export function sideAccuracy(accuracies: readonly number[]): number {
  if (accuracies.length === 0) return 100;
  return round1(accuracies.reduce((sum, accuracy) => sum + accuracy, 0) / accuracies.length);
}
