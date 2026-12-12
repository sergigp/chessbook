import type { Score } from '@chessbook/domain/chess/score';

/** `%eval` of each main-line move (keyed by the number of plies after which it holds), absent where not annotated. */
export function pgnEvals(_pgn: string): ReadonlyMap<number, Score> {
  return new Map();
}
