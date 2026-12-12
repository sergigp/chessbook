import type { Epd } from '@chessbook/domain/chess/epd';
import { playLine } from '@chessbook/domain/chess/position';
import type { Uci } from '@chessbook/domain/chess/uci';

/** The position after `moves` from `epd`; `epd` itself if a move is illegal. */
export function positionAfter(epd: Epd, moves: readonly string[]): Epd {
  return playLine([...moves] as Uci[], epd)?.at(-1)?.epdAfter ?? epd;
}
