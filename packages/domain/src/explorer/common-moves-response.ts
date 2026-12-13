import { z } from 'zod';
import { CommonMove } from './common-move';

export const CommonMovesResponse = z.object({
  moves: z.array(CommonMove),
  /** the network budget ran out: the position is still being fetched */
  pending: z.boolean(),
});
export type CommonMovesResponse = z.infer<typeof CommonMovesResponse>;
