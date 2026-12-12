import type { Score } from '../chess/score';
import type { Side } from '../chess/side';

/** Lichess win chance 0..100 for `side`; cp clamped to ±1000, mate counted as ±1000 toward the mating side. */
export function winChance(_score: Score, _side: Side): number {
  return 0;
}
