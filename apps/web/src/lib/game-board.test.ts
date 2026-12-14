import { describe, expect, it } from 'vitest';
import type { Uci } from '@chessbook/domain/chess/uci';
import { aGameAnalysis } from '../test-support/factories';
import {
  boardArrows,
  boardAtFlag,
  boardAtPly,
  boardAtTarget,
  boardLine,
  boardWithRefutation,
  refutationLine,
  playOnBoard,
  backToGame,
  boardPath,
  boardAtPathPly,
  boardBadge,
  moveAnnotations,
  showVariationPly,
  toggleFlag,
} from './game-board';

const MOVES = ['e2e4', 'e7e5', 'f1c4'] as Uci[];
const FLAG = aGameAnalysis().result!.flagged[0]!;
const ANALYSED = aGameAnalysis().result!.moves.map((move, index) =>
  index === 1 ? { ...move, classification: 'mistake' as const } : move,
);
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

  it('should point a game move at the ply after it', () => {
    expect(boardAtTarget({ kind: 'ply', ply: 2 })).toEqual(boardAtPly(2));
  });

  it('should draw a blue arrow per move of a variation', () => {
    const board = boardAtTarget({ kind: 'variation', ply: 2, moves: ['g1f3', 'b8c6'] as Uci[] });

    expect([board, boardArrows(board, [FLAG], VIEW)]).toEqual([
      { ply: 2, variation: { fromPly: 2, moves: ['g1f3', 'b8c6'] }, variationPly: 2, fromText: true },
      [
        { from: 'g1', to: 'f3', brush: 'blue' },
        { from: 'b8', to: 'c6', brush: 'blue' },
      ],
    ]);
  });

  it("should follow the game while the moves played are the game's", () => {
    expect([
      playOnBoard(MOVES, boardAtPly(1), uci('e7e5')),
      playOnBoard(MOVES, boardAtPly(0), uci('e2e4', 'e7e5')),
    ]).toEqual([boardAtPly(2), boardAtPly(1)]);
  });

  it('should start a variation at the first move off the game', () => {
    expect([
      playOnBoard(MOVES, boardAtPly(1), uci('c7c5')),
      playOnBoard(MOVES, boardAtPly(1), uci('e7e5', 'g1f3')),
    ]).toEqual([
      { ply: 1, variation: { fromPly: 1, moves: ['c7c5'] }, variationPly: 1 },
      { ply: 2, variation: { fromPly: 2, moves: ['g1f3'] }, variationPly: 0 },
    ]);
  });

  it('should keep the variation when its next move is played', () => {
    const board = { ply: 1, variation: { fromPly: 1, moves: uci('c7c5', 'g1f3') }, variationPly: 1 };

    expect(playOnBoard(MOVES, board, uci('g1f3'))).toEqual({ ...board, variationPly: 2 });
  });

  it('should keep the rest of the variation when its next move is played', () => {
    const board = { ply: 1, variation: { fromPly: 1, moves: uci('c7c5', 'g1f3', 'd7d6') }, variationPly: 1 };

    expect(playOnBoard(MOVES, board, uci('g1f3'))).toEqual({ ...board, variationPly: 2 });
  });

  it('should enter the variation when its first move is played on the game at its start', () => {
    const variation = { fromPly: 1, moves: uci('c7c5', 'g1f3', 'd7d6') };

    expect(playOnBoard(MOVES, { ply: 1, variation, variationPly: 0 }, uci('c7c5'))).toEqual({
      ply: 1,
      variation,
      variationPly: 1,
    });
  });

  it('should replace the rest of the variation with a line starting with its next move', () => {
    const board = { ply: 1, variation: { fromPly: 1, moves: uci('c7c5', 'g1f3', 'd7d6') }, variationPly: 1 };

    expect(playOnBoard(MOVES, board, uci('g1f3', 'b8c6'))).toEqual({
      ply: 1,
      variation: { fromPly: 1, moves: ['c7c5', 'g1f3', 'b8c6'] },
      variationPly: 2,
    });
  });

  it('should ignore an empty line played', () => {
    const board = { ply: 1, variation: { fromPly: 1, moves: uci('c7c5') }, variationPly: 1 };

    expect([playOnBoard(MOVES, boardAtPly(1), []), playOnBoard(MOVES, board, [])]).toEqual([boardAtPly(1), board]);
  });

  it('should replace the rest of the variation with another move', () => {
    const board = { ply: 1, variation: { fromPly: 1, moves: uci('c7c5', 'g1f3', 'd7d6') }, variationPly: 1 };

    expect(playOnBoard(MOVES, board, uci('c2c3'))).toEqual({
      ply: 1,
      variation: { fromPly: 1, moves: ['c7c5', 'c2c3'] },
      variationPly: 2,
    });
  });

  it('should show the first move of a line played', () => {
    expect(playOnBoard(MOVES, boardAtPly(1), uci('c7c5', 'g1f3', 'd7d6'))).toEqual({
      ply: 1,
      variation: { fromPly: 1, moves: ['c7c5', 'g1f3', 'd7d6'] },
      variationPly: 1,
    });
  });

  it("should go back to the game at the variation's start", () => {
    const variation = { fromPly: 1, moves: uci('c7c5', 'g1f3') };

    expect(backToGame({ ply: 1, variation, variationPly: 2 })).toEqual({ ply: 1, variation, variationPly: 0 });
  });

  it('should walk the path through the game into the variation', () => {
    const variation = { fromPly: 1, moves: uci('c7c5', 'g1f3') };
    const board = { ply: 1, variation, variationPly: 1 };

    expect([
      boardPath(board, 3),
      boardPath(boardAtPly(2), 3),
      boardAtPathPly(board, 3),
      boardAtPathPly(board, 1),
      boardAtPathPly({ ...board, variationPly: 0 }, 2),
    ]).toEqual([
      { ply: 2, maxPly: 3 },
      { ply: 2, maxPly: 3 },
      { ply: 1, variation, variationPly: 2 },
      { ply: 1, variation, variationPly: 0 },
      { ply: 2, variation, variationPly: 0 },
    ]);
  });

  it('should walk the path into a variation starting after several game moves', () => {
    const variation = { fromPly: 2, moves: uci('g1f3', 'b8c6', 'f1b5') };
    const board = { ply: 2, variation, variationPly: 3 };

    expect([
      boardPath(board, 3),
      boardPath({ ...board, variationPly: 0 }, 3),
      boardAtPathPly(board, 3),
      boardAtPathPly(board, 4),
    ]).toEqual([
      { ply: 5, maxPly: 5 },
      { ply: 2, maxPly: 3 },
      { ply: 2, variation, variationPly: 1 },
      { ply: 2, variation, variationPly: 2 },
    ]);
  });

  it('should skip showing a variation ply if there is no variation', () => {
    expect(showVariationPly(boardAtPly(2), 1)).toEqual(boardAtPly(2));
  });

  it('should keep the variation when a flagged move is selected', () => {
    const variation = { fromPly: 1, moves: uci('c7c5') };

    expect(boardAtFlag({ ply: 1, variation, variationPly: 1 }, FLAG)).toEqual({
      ply: 2,
      variation,
      variationPly: 0,
      selected: 2,
    });
  });

  it('should annotate the flagged moves of both sides by the ply after them', () => {
    expect([...moveAnnotations(ANALYSED)]).toEqual([
      [2, 'mistake'],
      [3, 'blunder'],
    ]);
  });

  it('should put the badge of a flagged game move on its destination square', () => {
    expect([boardBadge(boardAtPly(2), MOVES, ANALYSED), boardBadge(boardAtPly(3), MOVES, ANALYSED)]).toEqual([
      { square: 'e5', classification: 'mistake' },
      { square: 'c4', classification: 'blunder' },
    ]);
  });

  it('should skip the badge in a variation and on unflagged moves', () => {
    expect([
      boardBadge(boardWithRefutation(MOVES, FLAG), MOVES, ANALYSED),
      boardBadge(boardAtPly(1), MOVES, ANALYSED),
      boardBadge(boardAtPly(0), MOVES, ANALYSED),
    ]).toEqual([undefined, undefined, undefined]);
  });

  it('should play the refutation as a variation after the moves the game shares', () => {
    const moves = uci('e2e4', 'e7e5', 'f1c4', 'g8f6', 'b1c3');

    expect([boardWithRefutation(moves, FLAG), boardWithRefutation(uci(...moves.slice(0, 4), 'd2d3'), FLAG)]).toEqual([
      { ply: 4, variation: { fromPly: 4, moves: ['d2d3'] }, variationPly: 1, selected: 2 },
      { ply: 5, variationPly: 0, selected: 2 },
    ]);
  });
});

function uci(...moves: string[]): Uci[] {
  return moves as Uci[];
}

describe('the open key moment', () => {
  const moves = ['e2e4', 'e7e5', 'f1c4'] as Uci[];
  const flag = aGameAnalysis().result!.flagged[0]!;

  it('should toggle the open flag', () => {
    const open = toggleFlag(boardAtPly(3), flag);

    expect([open, toggleFlag(open, flag)]).toEqual([
      { ply: 2, variationPly: 0, selected: 2 },
      { ply: 2, variationPly: 0 },
    ]);
  });

  it('should keep the open flag through a variation and back to the game', () => {
    const played = playOnBoard(moves, toggleFlag(boardAtPly(3), flag), ['g1f3' as Uci]);
    const further = playOnBoard(moves, played, ['b8c6' as Uci]);

    expect([played.selected, further.selected, backToGame(further).selected]).toEqual([2, 2, 2]);
  });
});
