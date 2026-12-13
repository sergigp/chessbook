import { z } from 'zod';

export const ErrorCounts = z.object({
  blunders: z.number().int(),
  mistakes: z.number().int(),
  inaccuracies: z.number().int(),
});
export type ErrorCounts = z.infer<typeof ErrorCounts>;
