import type { Epd } from '@chessbook/domain/chess/epd';
import type { Side } from '@chessbook/domain/chess/side';

export type PieceRole = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen';

export interface CapturedMaterial {
  /** opponent pieces this side captured, pawns first */
  readonly captured: readonly PieceRole[];
  /** material lead, 0 unless this side is ahead */
  readonly lead: number;
}

export function capturedMaterial(epd: Epd): Readonly<Record<Side, CapturedMaterial>> {
  return { white: { captured: [], lead: 0 }, black: { captured: [], lead: 0 } };
}
