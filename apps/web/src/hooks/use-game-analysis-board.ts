import { useMemo, useState } from 'react';
import type { Uci } from '@chessbook/domain/chess/uci';
import { boardAtPly, boardLine, playOnBoard, type GameBoardState } from '../lib/game-board';
import { useSteppedLine } from './use-stepped-line';

export interface GameAnalysisBoard {
  readonly board: GameBoardState;
  /** the moves on screen (stepping towards the board's) */
  readonly line: readonly Uci[];
  /** the board is still stepping: moves would be played from the wrong position */
  readonly animating: boolean;
  show(board: GameBoardState): void;
  /** plays moves from the position shown */
  play(played: readonly Uci[]): void;
}

/** What the game page's board shows, from `startPly`. */
export function useGameAnalysisBoard(moves: readonly Uci[], startPly: number): GameAnalysisBoard {
  const [board, show] = useState<GameBoardState>(boardAtPly(startPly));
  const target = useMemo(() => boardLine(moves, board), [moves, board]);
  const { line, animating } = useSteppedLine(target);
  const play = (played: readonly Uci[]) => {
    if (!animating) show(playOnBoard(moves, board, played));
  };
  return { board, line, animating, show, play };
}
