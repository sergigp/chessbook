import { z } from 'zod';
import { CoachAvailability } from './coach-availability';
import { CoachExplanation } from './coach-explanation';
import { CoachTextStatus } from './coach-text-status';

/** The coach part of `GET /api/games/:gameId/analysis`. */
export const GameCoach = z.object({
  availability: CoachAvailability,
  /** of the summary; `unavailable` when the coach cannot write and no summary is stored */
  status: z.union([CoachTextStatus, z.literal('unavailable')]),
  summary: z.string().optional(),
  error: z.string().optional(),
  explanations: z.array(CoachExplanation),
});
export type GameCoach = z.infer<typeof GameCoach>;
