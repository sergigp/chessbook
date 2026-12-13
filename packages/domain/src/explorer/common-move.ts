import { z } from 'zod';
import { San } from '../chess/san';
import { Uci } from '../chess/uci';
import { Results } from './results';

/** A move of the band explorer at a position; `results` from White's view. */
export const CommonMove = z.object({ uci: Uci, san: San, games: z.number().int().min(1), results: Results });
export type CommonMove = z.infer<typeof CommonMove>;
