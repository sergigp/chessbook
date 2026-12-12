import type { Epd } from '@chessbook/domain/chess/epd';
import { playUci, type PlayedMove } from '@chessbook/domain/chess/position';
import type { Side } from '@chessbook/domain/chess/side';

export type PieceRole = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen';

/** Piece counts per side (kings left out). */
export type MaterialCount = Readonly<Record<Side, Readonly<Record<PieceRole, number>>>>;

/** Plies of a line measured before its material is read. */
export const LINE_MATERIAL_MAX_PLIES = 10;

const PIECE_VALUES: Readonly<Record<PieceRole, number>> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9 };
/** FEN letter of each role (upper case for White). */
const PIECE_LETTERS: Readonly<Record<PieceRole, string>> = {
  pawn: 'p',
  knight: 'n',
  bishop: 'b',
  rook: 'r',
  queen: 'q',
};

export function materialCount(epd: Epd): MaterialCount {
  const pieces = [...boardOf(epd)];
  const count = (letter: string) => pieces.filter((piece) => piece === letter).length;
  const sideCount = (letterOf: (letter: string) => string) => ({
    pawn: count(letterOf(PIECE_LETTERS.pawn)),
    knight: count(letterOf(PIECE_LETTERS.knight)),
    bishop: count(letterOf(PIECE_LETTERS.bishop)),
    rook: count(letterOf(PIECE_LETTERS.rook)),
    queen: count(letterOf(PIECE_LETTERS.queen)),
  });
  return { white: sideCount((letter) => letter.toUpperCase()), black: sideCount((letter) => letter) };
}

/**
 * Material at the end of `line` from `epd`: at most LINE_MATERIAL_MAX_PLIES, one more when the last one captures and the
 * line goes on. Undefined if a move is illegal.
 */
export function materialAfterLine(epd: Epd, line: readonly string[]): MaterialCount | undefined {
  const played = playMoves(epd, line.slice(0, LINE_MATERIAL_MAX_PLIES));
  if (!played) return undefined;
  const last = played.at(-1);
  const answer = line[LINE_MATERIAL_MAX_PLIES];
  if (!last || answer === undefined || !isCapture(last)) return materialCount(last?.epdAfter ?? epd);
  const answered = playUci(last.epdAfter, answer);
  return answered && materialCount(answered.epdAfter);
}

/** `side`'s material minus the opponent's, pawn 1, knight 3, bishop 3, rook 5, queen 9. */
export function materialBalance(count: MaterialCount, side: Side): number {
  const total = (pieces: Readonly<Record<PieceRole, number>>) =>
    pieces.pawn * PIECE_VALUES.pawn +
    pieces.knight * PIECE_VALUES.knight +
    pieces.bishop * PIECE_VALUES.bishop +
    pieces.rook * PIECE_VALUES.rook +
    pieces.queen * PIECE_VALUES.queen;
  return total(count[side]) - total(count[side === 'white' ? 'black' : 'white']);
}

function playMoves(epd: Epd, line: readonly string[]): readonly PlayedMove[] | undefined {
  return line.reduce<readonly PlayedMove[] | undefined>((played, uci) => {
    const next = played && playUci(played.at(-1)?.epdAfter ?? epd, uci);
    return next && [...played, next];
  }, []);
}

function isCapture({ epdBefore, epdAfter }: PlayedMove): boolean {
  const pieces = (epd: Epd) => boardOf(epd).replace(/[^a-z]/gi, '').length;
  return pieces(epdAfter) < pieces(epdBefore);
}

function boardOf(epd: Epd): string {
  return epd.split(' ')[0] ?? '';
}
