import { z } from 'zod';

/** Starting time and increment of a sudden-death clock, in seconds. */
export const ClockControl = z.object({ baseSeconds: z.number().positive(), incrementSeconds: z.number().min(0) });
export type ClockControl = z.infer<typeof ClockControl>;
