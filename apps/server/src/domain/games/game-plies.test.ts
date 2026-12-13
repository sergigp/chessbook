import { describe, expect, it } from 'vitest';
import archive from '../../infrastructure/repositories/__fixtures__/chesscom-archive.json';
import { START_EPD } from '@chessbook/domain/chess/epd';
import { mainLineOf, pliesOf, positionAfter } from './game-plies';

describe('pliesOf', () => {
  it('should read the main line of a chess.com PGN with clock comments', () => {
    const plies = pliesOf(archive.games[2]?.pgn ?? '');

    expect(plies.slice(0, 6).map((ply) => ply.uci)).toEqual(['e2e4', 'c7c5', 'g1f3', 'b8c6', 'f1c4', 'g7g6']);
  });

  it('should stop at the first illegal move', () => {
    expect(pliesOf('1. e4 e5 2. Ke3 Nc6').map((ply) => ply.san)).toEqual(['e4', 'e5']);
  });

  it('should read nothing from an empty PGN', () => {
    expect(pliesOf('')).toEqual([]);
  });
});

describe('mainLineOf', () => {
  it('should read the headers along with the main line', () => {
    const line = mainLineOf('[TimeControl "180+2"]\n[Termination "Normal"]\n\n1. e4 e5 2. Ke3 Nc6 *');

    expect(line).toEqual({
      plies: pliesOf('1. e4 e5'),
      headers: new Map([
        ['TimeControl', '180+2'],
        ['Termination', 'Normal'],
      ]),
    });
  });

  it('should read neither moves nor headers from an empty PGN', () => {
    expect(mainLineOf('')).toEqual({ plies: [], headers: new Map() });
  });
});

describe('positionAfter', () => {
  it('should give the position after a number of plies, the start before any', () => {
    const plies = pliesOf('1. e4 e5');

    expect([positionAfter(plies, 0), positionAfter(plies, 1), positionAfter(plies, 5)]).toEqual([
      START_EPD,
      plies[0]?.epdAfter,
      START_EPD,
    ]);
  });
});
