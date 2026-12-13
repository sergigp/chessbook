import { z } from 'zod';
import { Score } from '../chess/score';
import { Uci } from '../chess/uci';

/** Engine verdict on one position of the game's main line. */
export const PositionScore = z.object({
  /** White's point of view */
  score: Score,
  /** White's winning chances, 0–100 */
  winWhite: z.number(),
  /** engine move (standard UCI); absent for the final position */
  bestUci: Uci.optional(),
  /** best line from this position (UCI, up to 12 plies) */
  pv: z.array(Uci).optional(),
});
export type PositionScore = z.infer<typeof PositionScore>;
