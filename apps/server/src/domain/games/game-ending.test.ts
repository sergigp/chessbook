import { describe, expect, it } from 'vitest';
import { START_EPD, type Epd } from '@chessbook/domain/chess/epd';
import { playLine } from '@chessbook/domain/chess/position';
import type { Uci } from '@chessbook/domain/chess/uci';
import { gameEndingOf } from './game-ending';

const FOOLS_MATE = playLine(['f2f3', 'e7e5', 'g2g4', 'd8h4'] as Uci[])?.at(-1)?.epdAfter as Epd;

describe('gameEndingOf', () => {
  it('should map every chess.com termination', () => {
    const endings = [
      'hero won by resignation',
      'hero won on time',
      'hero won by abandonment',
      'Game drawn by agreement',
      'Game drawn by repetition',
      'Game drawn by stalemate',
      'Game drawn by insufficient material',
      'Game drawn by timeout vs insufficient material',
      'Game drawn by 50-move rule',
    ].map((termination) => ending(termination));

    expect(endings).toEqual([
      'resignation',
      'time',
      'abandonment',
      'agreement',
      'repetition',
      'stalemate',
      'insufficient-material',
      'insufficient-material',
      'fifty-move-rule',
    ]);
  });

  it('should read lichess time forfeit and abandonment', () => {
    expect([ending('Time forfeit'), ending('Abandoned')]).toEqual(['time', 'abandonment']);
  });

  it('should fall back to the final position for an unknown termination', () => {
    const stalemate = '7k/5Q2/6K1/8/8/8/8/8 b - -' as Epd;
    const bareKings = '7k/8/6K1/8/8/8/8/8 b - -' as Epd;

    expect([ending('Something else', FOOLS_MATE), ending(undefined, stalemate), ending('Normal', bareKings)]).toEqual([
      'checkmate',
      'stalemate',
      'insufficient-material',
    ]);
  });
});

function ending(termination: string | undefined, finalEpd: Epd = START_EPD) {
  const header = termination === undefined ? '' : `[Termination "${termination}"]\n`;
  return gameEndingOf({ pgn: `${header}\n1. e4 *\n`, result: '1-0' }, finalEpd);
}
