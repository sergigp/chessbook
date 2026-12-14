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
  const { ply, variationPly, selected } = board;
  if (ply !== selected || variationPly > 0 || attempted.has(ply) || played[0] === moves[ply]) return undefined;
  return flagged.find((flag) => flag.ply === ply);
}
