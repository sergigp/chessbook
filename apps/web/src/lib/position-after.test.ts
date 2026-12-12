import { describe, expect, it } from 'vitest';
import { START_EPD } from '@chessbook/domain/chess/epd';
import { epdAfter } from '../test-support/factories';
import { positionAfter } from './position-after';

describe('position after', () => {
  it('should play the moves from the position', () => {
    expect(positionAfter(START_EPD, ['e2e4', 'e7e5'])).toEqual(epdAfter('1.e4 e5'));
  });

  it('should stay at the position if a move is illegal', () => {
    expect(positionAfter(START_EPD, ['e2e4', 'e2e4'])).toEqual(START_EPD);
  });
});
