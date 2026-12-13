import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { moveAccuracy, sideAccuracy } from './accuracy';

describe('accuracy', () => {
  it('should be 100 for a move that keeps the win %', () => {
    expect([moveAccuracy(50, 50), moveAccuracy(40, 60)]).toEqual([100, 100]);
  });

  it('should fall with the drop', () => {
    expect(moveAccuracy(46, 28)).toBe(43.9);
  });

  it('should stay within 0 and 100', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 100, noNaN: true }),
        fc.double({ min: 0, max: 100, noNaN: true }),
        (a, b) => {
          const accuracy = moveAccuracy(a, b);
          expect(accuracy).toBeGreaterThanOrEqual(0);
          expect(accuracy).toBeLessThanOrEqual(100);
        },
      ),
    );
  });

  it('should average a side and default to 100', () => {
    expect([sideAccuracy([100, 80, 91.5]), sideAccuracy([])]).toEqual([90.5, 100]);
  });
});
