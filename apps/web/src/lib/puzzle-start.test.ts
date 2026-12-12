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
});
