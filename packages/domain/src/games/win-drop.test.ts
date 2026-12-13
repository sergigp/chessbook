import { describe, expect, it } from 'vitest';
import { winDrop } from './win-drop';

describe('win drop', () => {
  it('should give the win % a move cost, one decimal', () => {
    expect([winDrop({ winBefore: 52.4, winAfter: 34.1 }), winDrop({ winBefore: 55, winAfter: 30 })]).toEqual([
      18.3, 25,
    ]);
  });
});
