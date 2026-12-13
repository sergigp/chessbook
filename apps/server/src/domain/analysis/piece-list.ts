import type { Epd } from '@chessbook/domain/chess/epd';

const NAMES: Readonly<Record<string, string>> = {
  k: 'king',
  q: 'queen',
  r: 'rook',
  b: 'bishop',
  n: 'knight',
  p: 'pawn',
};
const FILES = 'abcdefgh';

/**
 * `White to move.\nWhite: king g1, rook f1, …\nBlack: …`, squares from a1 to h8: a decoded board so a language model
 * never has to read a FEN.
 */
export function pieceList(epd: Epd): string {
  const [board = '', turn = 'w'] = epd.split(' ');
  const squares = board
    .split('/')
    .reverse()
    .flatMap((rank, rankIndex) => piecesOfRank(rank, rankIndex + 1));
  const side = (white: boolean) =>
    squares
      .filter(({ piece }) => (piece === piece.toUpperCase()) === white)
      .map(({ piece, square }) => `${NAMES[piece.toLowerCase()] ?? piece} ${square}`)
      .join(', ') || '(none)';
  return `${turn === 'w' ? 'White' : 'Black'} to move.\nWhite: ${side(true)}\nBlack: ${side(false)}`;
}

/** The pieces of one FEN rank (`r1bqk2r`) with their squares. */
function piecesOfRank(rank: string, rankNumber: number): readonly PlacedPiece[] {
  return [...rank].reduce<{ readonly file: number; readonly pieces: readonly PlacedPiece[] }>(
    ({ file, pieces }, char) =>
      /\d/.test(char)
        ? { file: file + Number(char), pieces }
        : { file: file + 1, pieces: [...pieces, { piece: char, square: `${FILES[file] ?? '?'}${rankNumber}` }] },
    { file: 0, pieces: [] },
  ).pieces;
}

interface PlacedPiece {
  readonly piece: string;
  readonly square: string;
}
