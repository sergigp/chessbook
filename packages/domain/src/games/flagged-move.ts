import { z } from 'zod';
import { San } from '../chess/san';
import { Side } from '../chess/side';
import { Uci } from '../chess/uci';
import { MistakeFacts } from './mistake-facts';
import { MoveClassification } from './move-classification';

export const FlaggedMove = z.object({
  /** 0-based index of the move in the game */
  ply: z.number().int().min(0),
  side: Side,
  san: San,
  uci: Uci,
  classification: MoveClassification,
  /** my win % before (best available) and after the move */
  winBefore: z.number(),
  winAfter: z.number(),
  bestSan: San,
  /** standard UCI */
  bestUci: Uci,
  facts: MistakeFacts,
});
export type FlaggedMove = z.infer<typeof FlaggedMove>;
