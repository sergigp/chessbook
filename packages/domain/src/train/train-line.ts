import { z } from 'zod';
import { Epd } from '../chess/epd';
import { Score } from '../chess/score';
import { Uci } from '../chess/uci';

/**
 * Solution of an engine position: my move, then (reply, my move) pairs; one best score per move of mine. Also the
 * `POST /api/train/lines` body.
 */
export const TrainLine = z
  .object({ epd: Epd, moves: z.array(Uci).min(1).max(5), scores: z.array(Score).min(1).max(3) })
  .refine(
    ({ moves, scores }) => moves.length % 2 === 1 && scores.length === (moves.length + 1) / 2,
    'A line ends on my move and has one score per move of mine',
  );
export type TrainLine = z.infer<typeof TrainLine>;
