import { describe, expect, it } from 'vitest';
import { pgnEvals } from './pgn-evals';

describe('pgnEvals', () => {
  it('should read centipawn and mate annotations', () => {
    const pgn = '1. e4 { [%eval 0.17] } e5 { [%eval -1.2] [%clk 0:03:00] } 2. Qh5 { [%eval #-2] } *';

    expect([...pgnEvals(pgn)]).toEqual([
      [1, { cp: 17 }],
      [2, { cp: -120 }],
      [3, { mate: -2 }],
    ]);
  });

  it('should leave unannotated moves unscored', () => {
    expect([...pgnEvals('1. e4 e5 { good [%clk 0:03:00] } 2. Nf3 { [%eval 0.3] } *')]).toEqual([[3, { cp: 30 }]]);
  });
});
