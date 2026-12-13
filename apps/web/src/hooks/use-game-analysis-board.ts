import { useMemo, useState } from 'react';
import type { Uci } from '@chessbook/domain/chess/uci';
import { boardAtPly, boardLine, type GameBoardState } from '../lib/game-board';
import { useSteppedLine } from './use-stepped-line';

export interface GameAnalysisBoard {
  readonly board: GameBoardState;
  /** the moves on screen (stepping towards the board's) */
  readonly line: readonly Uci[];
  show(board: GameBoardState): void;
}

/** What the game page's board shows, from `startPly`. */
export function useGameAnalysisBoard(moves: readonly Uci[], startPly: number): GameAnalysisBoard {
  const [board, show] = useState<GameBoardState>(boardAtPly(startPly));
  const target = useMemo(() => boardLine(moves, board), [moves, board]);
  const { line } = useSteppedLine(target);
  return { board, line, show };
}
