import { z } from 'zod';

/** `POST /api/games/:gameId/coach` */
export const CoachRequest = z.object({
  /** write again even when stored */
  force: z.boolean().optional(),
  /** explain this move (0-based ply) first instead of writing the summary */
  ply: z.number().int().min(0).optional(),
});
export type CoachRequest = z.infer<typeof CoachRequest>;
