import { z } from 'zod';
import { San } from '../chess/san';
import { Uci } from '../chess/uci';
import { RepertoireId } from '../repertoire/repertoire-id';

/** Where a game left the repertoire that matched it best; `ply` indexes the game's moves. */
export const OffBook = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('mistake'),
    repertoireId: RepertoireId,
    ply: z.number().int().min(0),
    expectedUci: Uci,
    expectedSan: San,
  }),
  z.object({ kind: z.literal('gap'), repertoireId: RepertoireId, ply: z.number().int().min(0) }),
  /** left without a mistake or a needed gap (my turn with no saved move, or a rare opponent move) */
  z.object({ kind: z.literal('left'), repertoireId: RepertoireId, ply: z.number().int().min(0) }),
  z.object({ kind: z.literal('in-book'), repertoireId: RepertoireId }),
]);
export type OffBook = z.infer<typeof OffBook>;
