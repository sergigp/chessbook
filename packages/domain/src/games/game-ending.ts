import { z } from 'zod';

/** How a game ended. */
export const GameEnding = z.enum([
  'checkmate',
  'resignation',
  'time',
  'abandonment',
  'stalemate',
  'agreement',
  'repetition',
  'insufficient-material',
  'fifty-move-rule',
]);
export type GameEnding = z.infer<typeof GameEnding>;
