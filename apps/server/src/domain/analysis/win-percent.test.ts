import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { winPercent } from './win-percent';

describe('win percent', () => {
  it('should be 50 for an equal position', () => {
    expect(winPercent({ cp: 0 })).toBe(50);
  });

  it('should follow the Lichess curve', () => {
    expect([winPercent({ cp: 100 }), winPercent({ cp: -300 })].map((value) => value.toFixed(1))).toEqual([
      '59.1',
      '24.9',
    ]);
  });

  it('should saturate beyond a thousand centipawns', () => {
    expect(winPercent({ cp: 5000 })).toBe(winPercent({ cp: 1000 }));
  });

  it('should be 100 or 0 for a mate', () => {
    expect([winPercent({ mate: 3 }), winPercent({ mate: -1 })]).toEqual([100, 0]);
  });

  it('should rise with the score and mirror for the other side', () => {
    fc.assert(
      fc.property(fc.integer({ min: -2000, max: 2000 }), fc.integer({ min: 1, max: 200 }), (cp, step) => {
        expect(winPercent({ cp: cp + step })).toBeGreaterThanOrEqual(winPercent({ cp }));
        expect(winPercent({ cp }) + winPercent({ cp: -cp })).toBeCloseTo(100, 9);
      }),
    );
  });

  it('should be 0 for the side to move when it is mated', () => {
    expect(winPercent({ mate: 0 })).toBe(0);
  });
});
