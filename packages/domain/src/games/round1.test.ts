import { describe, expect, it } from 'vitest';
import { round1 } from './round1';

describe('round1', () => {
  it('should round to one decimal', () => {
    expect([round1(91), round1(85.46), round1(18.34)]).toEqual([91, 85.5, 18.3]);
  });
});
