import { describe, expect, it } from 'vitest';
import { CHECKMATE_CP, winChance } from './win-chance';

describe('winChance', () => {
  it('should give an even position fifty', () => {
    expect([winChance({ cp: 0 }, 'white'), winChance({ cp: 0 }, 'black')]).toEqual([50, 50]);
  });

  it('should mirror the chance for black', () => {
    expect(winChance({ cp: 300 }, 'black')).toBeCloseTo(24.9, 1);
    expect(winChance({ cp: 300 }, 'white')).toBeCloseTo(75.1, 1);
  });

  it('should clamp large scores', () => {
    expect(winChance({ cp: 5000 }, 'white')).toEqual(winChance({ cp: 1000 }, 'white'));
  });

  it('should count a mate as a thousand centipawns', () => {
    expect([winChance({ mate: -3 }, 'black'), winChance({ mate: 2 }, 'white')]).toEqual([
      winChance({ cp: -1000 }, 'black'),
      winChance({ cp: 1000 }, 'white'),
    ]);
  });

  it('should give a checkmated side nothing', () => {
    expect([
      winChance({ cp: -CHECKMATE_CP }, 'white'),
      winChance({ cp: -CHECKMATE_CP }, 'black'),
      winChance({ cp: CHECKMATE_CP }, 'white'),
      winChance({ cp: CHECKMATE_CP }, 'black'),
    ]).toEqual([0, 100, 100, 0]);
  });
});
