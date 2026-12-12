import type { Epd } from '@chessbook/domain/chess/epd';
import { epdAfterLine } from '@chessbook/domain/chess/position';
import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';

/** Position one ply before the puzzle, the opponent's last move and the puzzle position. */
export function puzzleStart({ id, line }: TrainPuzzle): {
  readonly contextEpd: Epd;
  readonly lastMove: string | undefined;
  readonly epd: Epd;
} {
  const lastMove = line.at(-1);
  return { contextEpd: epdAfterLine(line.slice(0, -1)) ?? id, lastMove, epd: id };
}
