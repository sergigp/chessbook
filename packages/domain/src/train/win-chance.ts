import type { Score } from '../chess/score';
import type { Side } from '../chess/side';

/**
 * Centipawns of a delivered checkmate (negative: White is mated), which no engine reports: the mating side has 100 and
 * the mated one 0.
 */
export const CHECKMATE_CP = 100_000;

const MAX_CP = 1000;
const STEEPNESS = 0.00368208;

/** Lichess win chance 0..100 for `side`; cp clamped to ±1000, mate counted as ±1000 toward the mating side. */
export function winChance(score: Score, side: Side): number {
  const white = whiteCp(score);
  const cp = side === 'white' ? white : -white;
  if (Math.abs(cp) === CHECKMATE_CP) return cp > 0 ? 100 : 0;
  const clamped = Math.max(-MAX_CP, Math.min(MAX_CP, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-STEEPNESS * clamped)) - 1);
}

function whiteCp(score: Score): number {
  if ('cp' in score) return score.cp;
  return score.mate > 0 ? MAX_CP : -MAX_CP;
}
