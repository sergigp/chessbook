import { z } from 'zod';

/** Engine score from White's point of view: centipawns or mate in n (negative: Black mates). */
export const Score = z.union([
  z.object({ cp: z.number().int() }).strict(),
  z.object({ mate: z.number().int() }).strict(),
]);
export type Score = z.infer<typeof Score>;
