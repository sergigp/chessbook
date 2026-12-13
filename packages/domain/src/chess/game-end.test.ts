import { describe, expect, it } from 'vitest';
import { Epd, START_EPD } from './epd';
import { gameEnd } from './game-end';

describe('game end', () => {
  it('should see a checkmate, a stalemate and bare kings', () => {
    expect(
      ['3R2k1/5ppp/8/8/8/8/8/6K1 b - -', '7k/5Q2/6K1/8/8/8/8/8 b - -', '7k/8/8/8/8/8/8/K7 w - -'].map((epd) =>
        gameEnd(Epd.parse(epd)),
      ),
    ).toEqual(['checkmate', 'draw', 'draw']);
  });

  it('should see nothing in a playable position', () => {
    expect(gameEnd(START_EPD)).toBeUndefined();
  });
});
