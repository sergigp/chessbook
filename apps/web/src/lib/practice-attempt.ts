import type { Uci } from '@chessbook/domain/chess/uci';
import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { GameBoardState } from './game-board';

/** The open key moment a move played on `board` attempts, unless already attempted or the move is the game's. */
export function attemptedMoment(
  board: GameBoardState,
  moves: readonly Uci[],
  played: readonly Uci[],
  flagged: readonly FlaggedMove[],
  attempted: ReadonlySet<number>,
): FlaggedMove | undefined {
  return undefined;
}
