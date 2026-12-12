import { z } from 'zod';

/** Moves per line that need preparing: positions reached after 2 × depth plies or more are not needed. */
export const LineDepth = z.number().int().min(1).max(60).brand('LineDepth');
export type LineDepth = z.infer<typeof LineDepth>;

/** The analysis walk stops at 120 plies, so 60 moves is no limit. */
export const NO_LINE_LIMIT: LineDepth = LineDepth.parse(60);

export const DEFAULT_LINE_DEPTH: LineDepth = LineDepth.parse(10);

export const LINE_DEPTH_PRESETS: readonly { readonly name: string; readonly moves: number }[] = [
  ...[5, 7, 10, 12, 15].map((moves) => ({ name: `${moves} moves`, moves })),
  { name: 'No limit', moves: NO_LINE_LIMIT },
];

/** Whether a position reached after `ply` plies is within the depth (`ply < 2 × depth`). */
export function isWithinLineDepth(ply: number, depth: number): boolean {
  return ply < 2 * depth;
}
