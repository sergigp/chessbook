import { z } from 'zod';

/** What the engine proves about one of my flagged moves. */
export const MistakeFacts = z.object({
  /** best line from the position before my move, starting with the best move (SAN, up to 8 plies) */
  bestLine: z.array(z.string()),
  /** other moves within 5 win % of the best, with my win % after each */
  alternatives: z.array(z.object({ san: z.string(), winPercent: z.number() })),
  /** set when no alternative is close: the best move was the only good one or clearly best */
  criticality: z.enum(['only-move', 'clearly-best']).optional(),
  /** the opponent's best play after my move (SAN, up to 6 plies) */
  refutation: z.array(z.string()),
  /** `Loses a bishop`, `Allows mate in 2`… when the lines prove it */
  reason: z.string().optional(),
});
export type MistakeFacts = z.infer<typeof MistakeFacts>;
