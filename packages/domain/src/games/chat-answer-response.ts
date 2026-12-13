import { z } from 'zod';

/** `POST /api/games/:gameId/chat`: the coach's answer to the question. */
export const ChatAnswerResponse = z.object({ answer: z.string() });
export type ChatAnswerResponse = z.infer<typeof ChatAnswerResponse>;
