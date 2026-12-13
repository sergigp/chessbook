import { z } from 'zod';

/** `POST /api/games/:gameId/chat` */
export const ChatQuestion = z.object({
  question: z.string().trim().min(1, 'Ask a question').max(2000),
  ply: z.number().int().min(0),
});
export type ChatQuestion = z.infer<typeof ChatQuestion>;
