import { describe, expect, it } from 'vitest';
import { START_EPD } from '@chessbook/domain/chess/epd';
import { epdAfter } from '../test-support/factories';
import { materialAfterLine, materialBalance, materialCount } from './material-balance';

const full = { pawn: 8, knight: 2, bishop: 2, rook: 2, queen: 1 };
const shuffle = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
/** nine plies after which ...dxe4 is the tenth */
const beforeCapture = ['e2e4', 'd7d5', 'b1c3', 'g8f6', 'g1f3', 'f6g8', 'f3g1', 'g8f6', 'g1f3'];

describe('material balance', () => {
  it('should count the pieces of each side', () => {
    expect(materialCount(START_EPD)).toEqual({ white: full, black: full });
  });

  it('should measure material at the end of a short line', () => {
    expect(materialAfterLine(epdAfter('1.e4 d5'), ['e4d5'])).toEqual({ white: full, black: { ...full, pawn: 7 } });
  });

  it('should stop a long line after ten plies', () => {
    const line = [...shuffle, ...shuffle, 'e2e4', 'd7d5', 'e4d5'];

    expect(materialAfterLine(START_EPD, line)).toEqual({ white: full, black: full });
  });

  it('should stop after a quiet tenth ply that empties squares', () => {
    // the tenth, ...Ng8, takes a knight back home: the capture after it is not measured
    const line = ['g1f3', 'd7d5', 'f3g1', 'g8f6', 'g1f3', 'f6g8', 'f3g1', 'g8f6', 'e2e4', 'f6g8', 'e4d5'];

    expect(materialAfterLine(START_EPD, line)).toEqual({ white: full, black: full });
  });

  it('should take one more ply to answer a capture on the tenth', () => {
    const line = [...beforeCapture, 'd5e4', 'c3e4', 'f6e4'];

    expect(materialAfterLine(START_EPD, line)).toEqual({ white: { ...full, pawn: 7 }, black: { ...full, pawn: 7 } });
  });

  it('should skip a line with an illegal move', () => {
    expect(materialAfterLine(START_EPD, ['e2e4', 'e2e4'])).toBeUndefined();
  });

  it('should weigh the material from either side', () => {
    const count = materialCount(epdAfter('1.e4 d5 2.exd5'));

    expect([materialBalance(count, 'white'), materialBalance(count, 'black')]).toEqual([1, -1]);
  });
});
