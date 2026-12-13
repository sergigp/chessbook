import { z } from 'zod';

export const CoachTextStatus = z.enum(['pending', 'writing', 'done', 'failed']);
export type CoachTextStatus = z.infer<typeof CoachTextStatus>;
