import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import { moveLabel } from './move-notation';

/**
 * "You played 2…e6, repertoire says g6", "Opponent played 2…Bf5, no answer saved", "Left book at 3.Nf3",
 * "Stayed in book", "No White repertoire".
 */
export function offBookText({ offBook, sanMoves, mySide }: GameListItem): string {
  if (!offBook) return `No ${mySide === 'white' ? 'White' : 'Black'} repertoire`;
  if (offBook.kind === 'in-book') return 'Stayed in book';
  const move = moveLabel(offBook.ply, sanMoves[offBook.ply] ?? '');
  switch (offBook.kind) {
    case 'mistake':
      return `You played ${move}, repertoire says ${offBook.expectedSan}`;
    case 'gap':
      return `Opponent played ${move}, no answer saved`;
    case 'left':
      return `Left book at ${move}`;
    default: {
      const never: never = offBook;
      return never;
    }
  }
}
