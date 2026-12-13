import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import { winDrop } from '@chessbook/domain/games/win-drop';

/** My flagged moves, worst first (largest drop, then earliest). */
export function worstFirst(flagged: readonly FlaggedMove[]): FlaggedMove[] {
  return flagged.toSorted((a, b) => winDrop(b) - winDrop(a) || a.ply - b.ply);
}
