import type { Epd } from '@chessbook/domain/chess/epd';
import type { Side } from '@chessbook/domain/chess/side';

export type PieceRole = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen';

/** Piece counts per side (kings left out). */
export type MaterialCount = Readonly<Record<Side, Readonly<Record<PieceRole, number>>>>;

/** Plies of a line measured before its material is read. */
export const LINE_MATERIAL_MAX_PLIES = 10;

export function materialCount(epd: Epd): MaterialCount {
  const none = { pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0 };
  return { white: none, black: none };
}

/**
 * Material at the end of `line` from `epd`: at most LINE_MATERIAL_MAX_PLIES, one more when the last one captures and the
 * line goes on. Undefined if a move is illegal.
 */
export function materialAfterLine(epd: Epd, line: readonly string[]): MaterialCount | undefined {
  return undefined;
}

/** `side`'s material minus the opponent's, pawn 1, knight 3, bishop 3, rook 5, queen 9. */
export function materialBalance(count: MaterialCount, side: Side): number {
  return 0;
}
