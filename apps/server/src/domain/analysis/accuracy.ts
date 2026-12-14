import type { Side } from '@chessbook/domain/chess/side';
import { round1 } from '@chessbook/domain/games/round1';

export interface SideAccuracies {
  readonly white: number;
  readonly black: number;
}

/** Accuracy (0–100, rounded to 0.1) of a move that lowered its player's win % from `winBefore` to `winAfter` (Lichess). */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  const drop = Math.max(0, winBefore - winAfter);
  return round1(Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669)));
}

/**
 * Lichess game accuracy of each side, rounded to 0.1, 100 for a side without moves.
 * `whiteWins`: White's win % (0–100) at every position, start included (moves + 1 values, or none).
 */
export function gameAccuracy(whiteWins: readonly number[], firstMover: Side): SideAccuracies {
  const moves = movesOf(whiteWins, firstMover);
  const meanOf = (side: Side) => {
    const own = moves.filter((move) => move.side === side);
    if (own.length === 0) return 100;
    return round1(own.reduce((sum, move) => sum + move.accuracy, 0) / own.length);
  };
  return { white: meanOf('white'), black: meanOf('black') };
}

/** Each move's side and accuracy, from the mover's win % before and after it. */
function movesOf(whiteWins: readonly number[], firstMover: Side) {
  const secondMover: Side = firstMover === 'white' ? 'black' : 'white';
  return whiteWins.slice(1).map((after, index) => {
    const before = whiteWins[index] ?? after;
    const side = index % 2 === 0 ? firstMover : secondMover;
    const accuracy = side === 'white' ? moveAccuracy(before, after) : moveAccuracy(100 - before, 100 - after);
    return { side, accuracy };
  });
}
