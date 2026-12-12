import { describe, expect, it } from 'vitest';
import { toScore } from './to-score';

describe('toScore', () => {
  it('should score a mate', () => {
    expect(toScore({ mate: -3 })).toEqual({ mate: -3 });
  });

  it('should score centipawns', () => {
    expect(toScore({ cp: -20 })).toEqual({ cp: -20 });
  });

  it('should have no score before the engine reported one', () => {
    expect(toScore({})).toBeUndefined();
  });
});
