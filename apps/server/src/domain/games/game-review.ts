import { z } from 'zod';
import { playUci, type PlayedMove } from '@chessbook/domain/chess/position';
import type { OffBook } from '@chessbook/domain/games/off-book';
import { Uci } from '@chessbook/domain/chess/uci';
import { RepertoireId } from '@chessbook/domain/repertoire/repertoire-id';
import { DeviationKind } from './deviation-kind';

/** Where a game left the repertoire that matched it best. */
export const GameReview = z.object({
  repertoireId: RepertoireId,
  kind: DeviationKind,
  /** index of the deviating ply; undefined when the game never left the repertoire */
  ply: z.number().int().min(0).optional(),
  expectedUci: Uci.optional(),
});
export type GameReview = z.infer<typeof GameReview>;

export function sameReview(a: GameReview | undefined, b: GameReview | undefined): boolean {
  return (
    a?.repertoireId === b?.repertoireId && a?.kind === b?.kind && a?.ply === b?.ply && a?.expectedUci === b?.expectedUci
  );
}

/** The stored review as the list shows it; undefined when the game has no review. */
export function offBookOf(review: GameReview | undefined, plies: readonly PlayedMove[]): OffBook | undefined {
  if (!review) return undefined;
  const { repertoireId, kind, ply, expectedUci } = review;
  if (ply === undefined) return { kind: 'in-book', repertoireId };
  if (kind === 'none') return { kind: 'left', repertoireId, ply };
  if (kind === 'gap') return { kind: 'gap', repertoireId, ply };
  const played = plies[ply];
  const expected = played && expectedUci ? playUci(played.epdBefore, expectedUci) : undefined;
  return expected
    ? { kind: 'mistake', repertoireId, ply, expectedUci: expected.uci, expectedSan: expected.san }
    : { kind: 'left', repertoireId, ply };
}
