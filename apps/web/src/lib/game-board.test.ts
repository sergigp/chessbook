import { describe, expect, it } from 'vitest';
import type { Uci } from '@chessbook/domain/chess/uci';
import { aGameAnalysis } from '../test-support/factories';
import { boardArrows, boardAtFlag, boardAtPly, boardLine, boardWithRefutation, refutationLine } from './game-board';

const MOVES = ['e2e4', 'e7e5', 'f1c4'] as Uci[];
const FLAG = aGameAnalysis().result!.flagged[0]!;
const VIEW = {
  startPly: 2,
  arrows: [
    { from: 'f1', to: 'c4', tone: 'played' as const },
    { from: 'g1', to: 'f3', tone: 'expected' as const },
  ],
};

describe('game board', () => {
  it('should show the game up to the ply then the preview', () => {
    expect([
      boardLine(MOVES, boardAtPly(1)),
      boardLine(MOVES, { ply: 3, variation: { fromPly: 3, moves: ['g8f6'] as Uci[] }, variationPly: 1 }),
    ]).toEqual([['e2e4'], ['e2e4', 'e7e5', 'f1c4', 'g8f6']]);
  });

  it('should select a flagged move before it is played', () => {
    expect(boardAtFlag(boardAtPly(0), FLAG)).toEqual({ ply: 2, variationPly: 0, selected: 2 });
  });

  it('should step through the refutation after the flagged move', () => {
    expect(boardWithRefutation(MOVES, FLAG)).toEqual({
      ply: 3,
      variation: { fromPly: 3, moves: ['g8f6', 'd2d3'] },
      variationPly: 2,
      selected: 2,
    });
  });

  it('should play the refutation up to its first illegal move', () => {
    expect(refutationLine(MOVES, { ...FLAG, facts: { ...FLAG.facts, refutation: ['Nf6', 'Ke3', 'd3'] } })).toEqual([
      'g8f6',
    ]);
  });

  it('should point at the selected move and the best one before it is played', () => {
    expect(boardArrows(boardAtFlag(boardAtPly(0), FLAG), [FLAG], VIEW)).toEqual([
      { from: 'f1', to: 'c4', brush: 'red' },
      { from: 'g1', to: 'f3', brush: 'green' },
    ]);
  });

  it('should point at the off-book moves when the page opens', () => {
    expect(boardArrows(boardAtPly(2), [FLAG], VIEW)).toEqual([
      { from: 'f1', to: 'c4', brush: 'red' },
      { from: 'g1', to: 'f3', brush: 'green' },
    ]);
  });

  it('should skip the arrows elsewhere and in a variation', () => {
    expect([
      boardArrows(boardAtPly(1), [FLAG], VIEW),
      boardArrows({ ...boardAtFlag(boardAtPly(0), FLAG), ply: 1 }, [FLAG], VIEW),
      boardArrows(boardWithRefutation(MOVES, FLAG), [FLAG], VIEW),
      boardArrows({ ply: 2, variation: { fromPly: 2, moves: ['g1f3'] as Uci[] }, variationPly: 1 }, [FLAG], VIEW),
    ]).toEqual([[], [], [], []]);
  });
});
