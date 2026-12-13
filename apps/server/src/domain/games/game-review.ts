import { z } from 'zod';
import type { PlayedMove } from '@chessbook/domain/chess/position';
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
  return undefined;
}
