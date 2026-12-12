import { describe, expect, it } from 'vitest';
import { START_EPD } from '@chessbook/domain/chess/epd';
import { epdAfter } from '../test-support/factories';
import { extendLine, lineSearchEpd, type LineDraft } from './train-line';

const start: LineDraft = { epd: START_EPD, maxMoves: 3, moves: [], scores: [] };
const second: LineDraft = { ...start, moves: ['e2e4', 'e7e5'], scores: [{ cp: 30 }] };

describe('train line', () => {
  it('should take the best move first', () => {
    const { draft } = extendLine(start, [line(30, 'e2e4'), line(20, 'd2d4')]);

    expect(draft).toEqual({ ...start, moves: ['e2e4'], scores: [{ cp: 30 }] });
  });

  it('should continue with the reply while the next move is the only good one', () => {
    const first = extendLine(start, [line(30, 'e2e4', 'e7e5')]);
    const next = extendLine(first.draft, [line(300, 'g1f3', 'b8c6'), line(0, 'd2d4')]);

    expect({ first, searched: lineSearchEpd(first.draft), next }).toEqual({
      first: { draft: second, done: false },
      searched: epdAfter('1.e4 e5'),
      next: {
        draft: { ...start, moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6'], scores: [{ cp: 30 }, { cp: 300 }] },
        done: false,
      },
    });
  });

  it('should stop when a second move is close', () => {
    expect(extendLine(second, [line(50, 'g1f3', 'b8c6'), line(30, 'd2d4')])).toEqual({
      draft: { ...second, moves: ['e2e4'] },
      done: true,
    });
  });

  it('should stop at the maximum moves', () => {
    expect(extendLine({ ...second, maxMoves: 2 }, [line(300, 'g1f3', 'b8c6'), line(0, 'd2d4')])).toEqual({
      draft: { ...second, maxMoves: 2, moves: ['e2e4', 'e7e5', 'g1f3'], scores: [{ cp: 30 }, { cp: 300 }] },
      done: true,
    });
  });

  it('should continue with the reply if the engine sees a single move', () => {
    expect(extendLine(second, [line(300, 'g1f3', 'b8c6')])).toEqual({
      draft: { ...second, moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6'], scores: [{ cp: 30 }, { cp: 300 }] },
      done: false,
    });
  });

  it('should end the line if the engine finds no move', () => {
    expect(extendLine(second, [])).toEqual({ draft: { ...second, moves: ['e2e4'] }, done: true });
  });

  it('should end the line if the best move has no score', () => {
    expect(extendLine(start, [{ pv: ['e2e4', 'e7e5'] }])).toEqual({ draft: start, done: true });
  });

  it('should stop when the principal variation has no reply', () => {
    expect(extendLine(start, [line(30, 'e2e4')])).toEqual({
      draft: { ...start, moves: ['e2e4'], scores: [{ cp: 30 }] },
      done: true,
    });
  });
});

function line(cp: number, ...pv: string[]) {
  return { cp, pv };
}
