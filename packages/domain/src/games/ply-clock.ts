import { z } from 'zod';

/** Clock of one ply: seconds left after it and seconds spent on it, each absent when unknown. */
export const PlyClock = z.object({ clock: z.number().optional(), spent: z.number().optional() });
export type PlyClock = z.infer<typeof PlyClock>;
