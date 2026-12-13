import { z } from 'zod';

/** How much a move lowered its player's winning chances. */
export const MoveClassification = z.enum(['best', 'good', 'inaccuracy', 'mistake', 'blunder']);
export type MoveClassification = z.infer<typeof MoveClassification>;

export const FLAGGED_CLASSIFICATIONS: readonly MoveClassification[] = ['inaccuracy', 'mistake', 'blunder'];

export function isFlagged(classification: MoveClassification | undefined): boolean {
  return classification !== undefined && FLAGGED_CLASSIFICATIONS.includes(classification);
}
