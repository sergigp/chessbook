import { z } from 'zod';
import { Score } from '../chess/score';
import { Uci } from '../chess/uci';

export const ScoredMove = z.object({ uci: Uci, score: Score });
export type ScoredMove = z.infer<typeof ScoredMove>;
