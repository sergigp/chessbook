import type { Side } from '@chessbook/domain/chess/side';

/** `Nf3` → `♘f3` for White, `♞f3` for Black; pawn moves and castling unchanged. */
export function figurineSan(san: string, side: Side): string {
  return '';
}
