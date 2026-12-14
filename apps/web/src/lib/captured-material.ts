import type { Epd } from '@chessbook/domain/chess/epd';
import type { Side } from '@chessbook/domain/chess/side';

export type PieceRole = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen';

export interface CapturedMaterial {
  /** opponent pieces this side captured, pawns first */
  readonly captured: readonly PieceRole[];
  /** material lead, 0 unless this side is ahead */
  readonly lead: number;
}

/** In the order captured pieces are listed: FEN letter, pieces each side starts with, value. */
const PIECES: readonly { role: PieceRole; letter: string; count: number; value: number }[] = [
  { role: 'pawn', letter: 'p', count: 8, value: 1 },
  { role: 'knight', letter: 'n', count: 2, value: 3 },
  { role: 'bishop', letter: 'b', count: 2, value: 3 },
  { role: 'rook', letter: 'r', count: 2, value: 5 },
  { role: 'queen', letter: 'q', count: 1, value: 9 },
];

export function capturedMaterial(epd: Epd): Readonly<Record<Side, CapturedMaterial>> {
  const board = [...(epd.split(' ')[0] ?? '')];
  const onBoard = (letter: string) => board.filter((square) => square === letter).length;
  const material = (letterOf: (letter: string) => string) =>
    PIECES.reduce((sum, { letter, value }) => sum + onBoard(letterOf(letter)) * value, 0);
  const balance = material((letter) => letter.toUpperCase()) - material((letter) => letter);
  const missing = (letterOf: (letter: string) => string) =>
    PIECES.flatMap(({ role, letter, count }) =>
      Array.from({ length: Math.max(0, count - onBoard(letterOf(letter))) }, () => role),
    );
  return {
    white: { captured: missing((letter) => letter), lead: Math.max(0, balance) },
    black: { captured: missing((letter) => letter.toUpperCase()), lead: Math.max(0, -balance) },
  };
}
