import { useMemo, useState } from 'react';
import type { Uci } from '@chessbook/domain/chess/uci';
import { boardAtPathPly, boardAtPly, boardLine, boardPath, playOnBoard, type GameBoardState } from '../lib/game-board';
import { useBoardNavigation } from './use-board-navigation';
import { STEP_MS, useSteppedLine } from './use-stepped-line';

export interface GameAnalysisBoard {
  readonly board: GameBoardState;
  /** the moves on screen (stepping towards the board's) */
  readonly line: readonly Uci[];
  /** the board is still stepping: moves would be played from the wrong position */
  readonly animating: boolean;
  /** shows `board` at once, or one move at a time with `stepped` (a refutation played out) */
  show(board: GameBoardState, stepped?: boolean): void;
  /** where the board is on the path ←/→/Home/End step through */
  readonly path: { readonly ply: number; readonly maxPly: number };
  goTo(pathPly: number): void;
  /** plays moves from the position shown */
  play(played: readonly Uci[]): void;
}

/** What the game page's board shows, from `startPly`, stepped through with ←/→/Home/End: jumps show at once, moves played step. */
export function useGameAnalysisBoard(moves: readonly Uci[], startPly: number): GameAnalysisBoard {
  const [{ board, stepped }, setShown] = useState({ board: boardAtPly(startPly), stepped: false });
  const target = useMemo(() => boardLine(moves, board), [moves, board]);
  const { line, animating } = useSteppedLine(target, STEP_MS, stepped);
  const show = (next: GameBoardState, steps = false) => setShown({ board: next, stepped: steps });
  const play = (played: readonly Uci[]) => {
    if (!animating) show(playOnBoard(moves, board, played), true);
  };
  const path = boardPath(board, moves.length);
  const goTo = (pathPly: number) => show(boardAtPathPly(board, pathPly));
  useBoardNavigation({ ...path, onNavigate: goTo });
  return { board, line, animating, path, show, goTo, play };
}
