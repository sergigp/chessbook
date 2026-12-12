import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';

/** Position one ply before the puzzle, the opponent's last move and the puzzle position. */
export function puzzleStart(puzzle: TrainPuzzle): {
  readonly contextEpd: string;
  readonly lastMove: string;
  readonly epd: string;
} {
  return { contextEpd: puzzle.id, lastMove: '', epd: puzzle.id };
}
