import { z } from 'zod';
import { Epd } from '../chess/epd';

export const TrainWork = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('position'), epd: Epd }),
  z.object({ kind: z.literal('line'), epd: Epd, maxMoves: z.number().int().min(1).max(3) }),
]);
export type TrainWork = z.infer<typeof TrainWork>;
