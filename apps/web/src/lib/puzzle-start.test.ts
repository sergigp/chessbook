import { describe, expect, it } from 'vitest';
import { epdAfter, trainPuzzle } from '../test-support/factories';
import { puzzleStart } from './puzzle-start';

describe('puzzleStart', () => {
  it('should start one ply before the position', () => {
    expect(puzzleStart(trainPuzzle())).toEqual({
      contextEpd: epdAfter('1.e4'),
      lastMove: 'e7e5',
      epd: epdAfter('1.e4 e5'),
    });
  });

  it("should start before the opponent's last move of a longer line", () => {
    const puzzle = trainPuzzle({ id: epdAfter('1.e4 e5 2.Nf3'), mySide: 'black', line: ['e2e4', 'e7e5', 'g1f3'] });

    expect(puzzleStart(puzzle)).toEqual({
      contextEpd: epdAfter('1.e4 e5'),
      lastMove: 'g1f3',
      epd: epdAfter('1.e4 e5 2.Nf3'),
    });
  });
});
