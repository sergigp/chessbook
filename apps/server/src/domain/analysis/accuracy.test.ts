import type { Side } from '@chessbook/domain/chess/side';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { gameAccuracy, moveAccuracy, type SideAccuracies } from './accuracy';
import { winPercent } from './win-percent';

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

  // the inputs and values of Lichess's AccuracyPercentTest
  it('should rate two good moves 100 for both sides', () => {
    expectClose(lichessGame([15, 15]), { white: 100, black: 100 }, 1);
  });

  it('should rate a blunder on the first move close to 10', () => {
    expectClose(lichessGame([-900, -900]), { white: 10, black: 100 }, 5, 1);
    expectClose(lichessGame([15, 900]), { white: 100, black: 10 }, 1, 5);
    expectClose(lichessGame([-900, 0]), { white: 10, black: 10 }, 5);
  });

  it('should rate 20 perfect moves and a White blunder close to 50', () => {
    const perfect = (moves: number) => Array.from({ length: moves }, () => 15);

    expectClose(lichessGame([...perfect(20), -900]), { white: 50, black: 100 }, 5, 1);
    expectClose(lichessGame([...perfect(21), 900]), { white: 100, black: 50 }, 1, 5);
  });

  it('should rate steady 65, 150 and 500 centipawn losses close to 76, 54 and 20', () => {
    const losing = (white: number) => Array.from({ length: 50 }, () => [white, 15]).flat();

    expectClose(lichessGame(losing(-50)), { white: 76, black: 76 }, 8);
    expectClose(lichessGame(losing(-135)), { white: 54, black: 54 }, 8);
    expectClose(lichessGame(losing(-485)), { white: 20, black: 20 }, 8);
  });

  it('should weigh each move of a long game by the volatility around it', () => {
    // 39 moves: windows of 3 positions; the value is lila's gameAccuracy run on the same evaluations
    const swings = Array.from({ length: 35 }, (_, index) => [40, 40, 40, -250, 40, 250, 40][index % 7] ?? 40);

    expect(lichessGame([-200, 150, -100, 100, ...swings])).toEqual({ white: 66.9, black: 63.5 });
  });

  it('should rate the moves of the side that moved first when Black starts', () => {
    expectClose(lichessGame([15, 15], 'black'), { white: 100, black: 100 }, 1);
    expectClose(lichessGame([15, -900], 'black'), { white: 10, black: 100 }, 5, 1);
  });

  it('should rate a side without moves 100', () => {
    expect(gameAccuracy([], 'white')).toEqual({ white: 100, black: 100 });
  });

  it('should keep game accuracy within 0 and 100', () => {
    fc.assert(
      fc.property(
        fc.array(fc.double({ min: 0, max: 100, noNaN: true }), { maxLength: 80 }),
        fc.constantFrom('white' as const, 'black' as const),
        (wins, firstMover) => {
          const { white, black } = gameAccuracy(wins, firstMover);
          expect(Math.min(white, black)).toBeGreaterThanOrEqual(0);
          expect(Math.max(white, black)).toBeLessThanOrEqual(100);
        },
      ),
    );
  });
});

/** Game accuracy of the evaluations after each move (centipawns, White's view), starting from +15. */
function lichessGame(cps: readonly number[], firstMover: Side = 'white') {
  return gameAccuracy(
    [15, ...cps].map((cp) => winPercent({ cp })),
    firstMover,
  );
}

function expectClose(actual: SideAccuracies, expected: SideAccuracies, within: number, blackWithin = within) {
  expect(Math.abs(actual.white - expected.white), `white ${actual.white}`).toBeLessThanOrEqual(within);
  expect(Math.abs(actual.black - expected.black), `black ${actual.black}`).toBeLessThanOrEqual(blackWithin);
}
