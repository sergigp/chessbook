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
  return { white: accuracyOfSide(moves, 'white'), black: accuracyOfSide(moves, 'black') };
}

interface WeightedMove {
  readonly side: Side;
  readonly accuracy: number;
  readonly weight: number;
}

/** Mean of the volatility-weighted mean and the harmonic mean of the side's move accuracies. */
function accuracyOfSide(moves: readonly WeightedMove[], side: Side): number {
  const own = moves.filter((move) => move.side === side);
  if (own.length === 0) return 100;
  const weighted = sum(own.map((move) => move.accuracy * move.weight)) / sum(own.map((move) => move.weight));
  const harmonic = own.length / sum(own.map((move) => 1 / Math.max(1, move.accuracy)));
  return round1((weighted + harmonic) / 2);
}

/** How volatile the game was around each move: the spread of White's win % in its window, clamped. */
function volatilityWeights(whiteWins: readonly number[]): number[] {
  const size = Math.max(2, Math.min(8, Math.floor((whiteWins.length - 1) / 10)));
  // the first windows repeat the first one, so there is one window per move
  const leading = Array.from({ length: Math.min(size, whiteWins.length) - 2 }, () => whiteWins.slice(0, size));
  const sliding = Array.from({ length: whiteWins.length - size + 1 }, (_, start) =>
    whiteWins.slice(start, start + size),
  );
  return [...leading, ...sliding].map((window) => Math.max(0.5, Math.min(12, standardDeviation(window))));
}

function standardDeviation(values: readonly number[]): number {
  const mean = sum(values) / values.length;
  return Math.sqrt(sum(values.map((value) => (value - mean) ** 2)) / values.length);
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Each move's side, weight and accuracy, from the mover's win % before and after it. */
function movesOf(whiteWins: readonly number[], firstMover: Side): WeightedMove[] {
  const secondMover: Side = firstMover === 'white' ? 'black' : 'white';
  const weights = whiteWins.length < 2 ? [] : volatilityWeights(whiteWins);
  return whiteWins.slice(1).map((after, index) => {
    const before = whiteWins[index] ?? after;
    const side = index % 2 === 0 ? firstMover : secondMover;
    const accuracy = side === 'white' ? moveAccuracy(before, after) : moveAccuracy(100 - before, 100 - after);
    return { side, accuracy, weight: weights[index] ?? 0.5 };
  });
}
