import { z } from 'zod';

/** Whether the AI coach can write: `off` in settings, Claude CLI `missing` or `signed-out`. */
export const CoachAvailability = z.enum(['available', 'off', 'missing', 'signed-out']);
export type CoachAvailability = z.infer<typeof CoachAvailability>;
