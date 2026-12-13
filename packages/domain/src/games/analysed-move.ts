import { z } from 'zod';
import { San } from '../chess/san';
import { Uci } from '../chess/uci';
import { MoveClassification } from './move-classification';

/** One ply of the game; classification, accuracy and clock only for my moves. */
export const AnalysedMove = z.object({
  san: San,
  uci: Uci,
  classification: MoveClassification.optional(),
  accuracy: z.number().optional(),
  /** seconds left after the move */
  clock: z.number().optional(),
  /** seconds spent on the move */
  spent: z.number().optional(),
});
export type AnalysedMove = z.infer<typeof AnalysedMove>;
