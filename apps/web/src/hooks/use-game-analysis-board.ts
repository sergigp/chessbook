import { useMemo, useState } from 'react';
import type { Uci } from '@chessbook/domain/chess/uci';
import { boardAtPathPly, boardAtPly, boardLine, boardPath, playOnBoard, type GameBoardState } from '../lib/game-board';
import { useBoardNavigation } from './use-board-navigation';
import { useSteppedLine } from './use-stepped-line';

export interface GameAnalysisBoard {
  readonly board: GameBoardState;
  /** the moves on screen (stepping towards the board's) */
  readonly line: readonly Uci[];
  /** the board is still stepping: moves would be played from the wrong position */
  readonly animating: boolean;
  show(board: GameBoardState): void;
  /** where the board is on the path ←/→/Home/End step through */
  readonly path: { readonly ply: number; readonly maxPly: number };
  goTo(pathPly: number): void;
  /** plays moves from the position shown */
  play(played: readonly Uci[]): void;
}

/** What the game page's board shows, from `startPly`, stepped through with ←/→/Home/End. */
export function useGameAnalysisBoard(moves: readonly Uci[], startPly: number): GameAnalysisBoard {
  const [board, show] = useState<GameBoardState>(boardAtPly(startPly));
  const target = useMemo(() => boardLine(moves, board), [moves, board]);
  const { line, animating } = useSteppedLine(target);
  const play = (played: readonly Uci[]) => {
    if (!animating) show(playOnBoard(moves, board, played));
  };
  const path = boardPath(board, moves.length);
  const goTo = (pathPly: number) => show(boardAtPathPly(board, pathPly));
  useBoardNavigation({ ...path, onNavigate: goTo });
  return { board, line, animating, path, show, goTo, play };
}
