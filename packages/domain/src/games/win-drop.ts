import type { FlaggedMove } from './flagged-move';
import { round1 } from './round1';

/** How many win % the move cost its player, one decimal. */
export function winDrop(flag: Pick<FlaggedMove, 'winBefore' | 'winAfter'>): number {
  return round1(flag.winBefore - flag.winAfter);
}
