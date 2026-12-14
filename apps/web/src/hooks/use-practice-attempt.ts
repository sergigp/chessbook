import type { Uci } from '@chessbook/domain/chess/uci';
import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import type { GameBoardState } from '../lib/game-board';
import type { YourLineVerdict } from '../lib/your-line';

export interface PracticeAttempt {
  /** call before a move is played on the board */
  onPlay(board: GameBoardState, played: readonly Uci[]): void;
  readonly status: 'none' | 'pending' | 'saved' | { readonly error: string };
}

/** Grades the attempt once `yourLineVerdict` is graded and sends it as a Train answer. */
export function usePracticeAttempt(
  game: GameListItem,
  flagged: readonly FlaggedMove[],
  verdict: YourLineVerdict | undefined,
): PracticeAttempt {
  return { onPlay: () => undefined, status: 'none' };
}
