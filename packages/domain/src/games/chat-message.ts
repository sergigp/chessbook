import { z } from 'zod';

export const ChatMessage = z.object({
  role: z.enum(['user', 'coach']),
  /** plies on the board when the question was asked */
  ply: z.number().int().min(0),
  text: z.string(),
  createdAt: z.string(),
});
export type ChatMessage = z.infer<typeof ChatMessage>;
