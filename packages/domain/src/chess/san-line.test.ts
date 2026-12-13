import { describe, expect, it } from 'vitest';
import { sanLine } from './san-line';
import { epdAfter } from './testing/epd-after';

describe('san line', () => {
  it('should convert uci moves to san', () => {
    expect(sanLine(epdAfter('1.e4 e5'), ['g1f3', 'b8c6', 'f1b5'])).toEqual(['Nf3', 'Nc6', 'Bb5']);
  });

  it('should stop at the first illegal move', () => {
    expect(sanLine(epdAfter('1.e4 e5'), ['g1f3', 'e2e4', 'b1c3'])).toEqual(['Nf3']);
  });
});
