import { z } from 'zod';

/** `POST /api/games/:gameId/coach`: the coach writes the text next. */
export const CoachRequestResponse = z.object({ status: z.literal('pending') });
export type CoachRequestResponse = z.infer<typeof CoachRequestResponse>;
