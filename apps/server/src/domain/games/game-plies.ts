import { START_EPD, type Epd } from '@chessbook/domain/chess/epd';
import { playSan, type PlayedMove } from '@chessbook/domain/chess/position';
import { emptyHeaders, parsePgn } from 'chessops/pgn';

/** The main line of a PGN's first game with its headers, read in one parse. */
export interface MainLine {
  readonly plies: PlayedMove[];
  readonly headers: ReadonlyMap<string, string>;
}

/** Main line and headers of the first game of a PGN from the standard start, stopping at the first illegal move. */
export function mainLineOf(pgn: string): MainLine {
  const game = parsePgn(pgn, emptyHeaders)[0];
  if (!game) return { plies: [], headers: new Map() };
  const { plies } = [...game.moves.mainline()].reduce<{ plies: PlayedMove[]; legal: boolean }>(
    ({ plies, legal }, node) => {
      const move = legal ? playSan(plies.at(-1)?.epdAfter ?? START_EPD, node.san) : undefined;
      return move ? { plies: [...plies, move], legal } : { plies, legal: false };
    },
    { plies: [], legal: true },
  );
  return { plies, headers: new Map(game.headers) };
}

/** Main line of the first game of a PGN from the standard start, stopping at the first illegal move. */
export function pliesOf(pgn: string): PlayedMove[] {
  return mainLineOf(pgn).plies;
}

/** The position after the first `count` plies of a main line (the start for 0 or fewer). */
export function positionAfter(plies: readonly PlayedMove[], count: number): Epd {
  return (count > 0 ? plies[count - 1]?.epdAfter : undefined) ?? START_EPD;
}
