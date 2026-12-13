import type { Side } from '@chessbook/domain/chess/side';

const FIGURINES: Readonly<Record<Side, Readonly<Record<string, string>>>> = {
  white: { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘' },
  black: { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞' },
};

/** `Nf3` → `♘f3` for White, `♞f3` for Black; pawn moves and castling unchanged. */
export function figurineSan(san: string, side: Side): string {
  const figurine = FIGURINES[side][san.charAt(0)];
  return figurine ? `${figurine}${san.slice(1)}` : san;
}
