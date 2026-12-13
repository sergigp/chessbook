import { z } from 'zod';
import { CoachTextStatus } from './coach-text-status';

/** A coach text about one of my flagged moves (by its 0-based ply). */
export const CoachExplanation = z.object({
  ply: z.number().int().min(0),
  status: CoachTextStatus,
  text: z.string().optional(),
  error: z.string().optional(),
});
export type CoachExplanation = z.infer<typeof CoachExplanation>;
