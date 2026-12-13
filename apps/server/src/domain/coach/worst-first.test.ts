import { describe, expect, it } from 'vitest';
import { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import { worstFirst } from './worst-first';

describe('worst first', () => {
  it('should order flagged moves by drop, then earliest first', () => {
    const flagged = [aFlag(4, 60, 50), aFlag(2, 60, 30), aFlag(0, 60, 50)];

    expect(worstFirst(flagged).map((flag) => flag.ply)).toEqual([2, 0, 4]);
  });
});

function aFlag(ply: number, winBefore: number, winAfter: number): FlaggedMove {
  return FlaggedMove.parse({
    ply,
    side: 'white',
    san: 'e4',
    uci: 'e2e4',
    classification: 'mistake',
    winBefore,
    winAfter,
    bestSan: 'd4',
    bestUci: 'd2d4',
    facts: { bestLine: ['d4'], alternatives: [], refutation: [] },
  });
}
