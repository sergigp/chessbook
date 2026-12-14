import { describe, expect, it } from 'vitest';
import type { Uci } from '@chessbook/domain/chess/uci';
import { aGameAnalysis } from '../test-support/factories';
import { moveVerdict } from './move-verdict';

const MOVES = ['e2e4', 'e7e5', 'f1c4'] as Uci[];
const RESULT = aGameAnalysis().result!;

describe('move verdict', () => {
  it('should give the move played and the best move with their scores and line', () => {
    const positions = RESULT.positions.map((position, index) => ({
      ...position,
      score: { cp: index * 10 },
      ...(index === 2 && { pv: ['g1f3', 'b8c6'] as Uci[] }),
    }));

    expect(moveVerdict({ ...RESULT, positions }, MOVES, 3)).toEqual({
      played: { san: 'Bc4', classification: 'blunder', score: { cp: 30 } },
      best: { san: 'Nf3', score: { cp: 20 }, line: '2.♘f3 ♞c6' },
    });
  });

  it('should give the best move alone as its line if the position has no line', () => {
    const positions = RESULT.positions.map((position, index) => ({ ...position, score: { cp: index * 10 } }));

    expect(moveVerdict({ ...RESULT, positions }, MOVES, 3)).toEqual({
      played: { san: 'Bc4', classification: 'blunder', score: { cp: 30 } },
      best: { san: 'Nf3', score: { cp: 20 }, line: '2.♘f3' },
    });
  });

  it("should give only the move when it was the engine's", () => {
    expect(moveVerdict(RESULT, MOVES, 1)).toEqual({
      played: { san: 'e4', classification: 'best', score: { cp: 35 } },
    });
  });

  it('should skip the start position and unclassified moves', () => {
    expect([moveVerdict(RESULT, MOVES, 0), moveVerdict(RESULT, MOVES, 2)]).toEqual([undefined, undefined]);
  });
});
