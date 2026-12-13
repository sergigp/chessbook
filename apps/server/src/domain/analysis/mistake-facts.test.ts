import { describe, expect, it } from 'vitest';
import { Epd } from '@chessbook/domain/chess/epd';
import { mistakeFacts } from './mistake-facts';

/** Black to move; the rook on d8 guards nothing, White's queen d1 eyes d8 once the d-file opens */
const BEFORE = Epd.parse('3r2k1/5ppp/8/8/8/8/5PPP/3Q2K1 b - -');

describe('mistake facts', () => {
  it('should give the best line, the refutation and the proven reason', () => {
    const facts = mistakeFacts({
      side: 'black',
      epd: BEFORE,
      moveUci: 'd8d2',
      before: { depth: 16, lines: [{ score: { cp: 0 }, pv: ['d8d1'] }] },
      after: { score: { cp: 500 }, pv: ['d1d2'] },
    });

    expect(facts).toEqual({
      bestLine: ['Rxd1#'],
      alternatives: [],
      refutation: ['Qxd2'],
      reason: 'Loses a rook',
    });
  });

  it('should prefer a missed mate the best line proves', () => {
    const facts = mistakeFacts({
      side: 'black',
      epd: BEFORE,
      moveUci: 'd8d2',
      before: { depth: 16, lines: [{ score: { mate: 1 }, pv: ['d8d1'] }] },
      after: { score: { cp: 500 }, pv: ['d1d2'] },
    });

    expect(facts).toEqual({
      bestLine: ['Rxd1#'],
      alternatives: [],
      refutation: ['Qxd2'],
      reason: 'Missed mate in 1',
    });
  });

  it('should keep up to two close alternatives with my win % after them', () => {
    const facts = mistakeFacts({
      side: 'black',
      epd: BEFORE,
      moveUci: 'h7h6',
      before: {
        depth: 16,
        lines: [
          { score: { cp: 0 }, pv: ['g7g6'] },
          { score: { cp: -20 }, pv: ['f7f6'] },
          { score: { cp: -30 }, pv: ['h7h5'] },
          { score: { cp: -40 }, pv: ['g8f8'] },
        ],
      },
      after: { score: { cp: 0 }, pv: [] },
    });

    expect(facts).toEqual({
      bestLine: ['g6'],
      alternatives: [
        { san: 'f6', winPercent: 48.2 },
        { san: 'h5', winPercent: 47.2 },
      ],
      refutation: [],
    });
  });

  it('should call the best move the only move when the next one is far worse', () => {
    const facts = mistakeFacts({
      side: 'black',
      epd: BEFORE,
      moveUci: 'h7h6',
      before: {
        depth: 16,
        lines: [
          { score: { cp: 0 }, pv: ['g7g6'] },
          { score: { cp: -400 }, pv: ['f7f6'] },
        ],
      },
      after: { score: { cp: 400 }, pv: [] },
    });

    expect(facts).toEqual({ bestLine: ['g6'], alternatives: [], refutation: [], criticality: 'only-move' });
  });

  it('should call it clearly best for a moderate gap', () => {
    const facts = mistakeFacts({
      side: 'black',
      epd: BEFORE,
      moveUci: 'h7h6',
      before: {
        depth: 16,
        lines: [
          { score: { cp: 0 }, pv: ['g7g6'] },
          { score: { cp: -100 }, pv: ['f7f6'] },
        ],
      },
      after: { score: { cp: 100 }, pv: [] },
    });

    expect(facts).toEqual({ bestLine: ['g6'], alternatives: [], refutation: [], criticality: 'clearly-best' });
  });

  it('should skip alternatives without a playable first move', () => {
    const facts = mistakeFacts({
      side: 'black',
      epd: BEFORE,
      moveUci: 'h7h6',
      before: {
        depth: 16,
        lines: [
          { score: { cp: 0 }, pv: ['g7g6'] },
          { score: { cp: -10 }, pv: [] },
          { score: { cp: -20 }, pv: ['a1a8'] },
        ],
      },
      after: { score: { cp: 0 }, pv: [] },
    });

    expect(facts).toEqual({ bestLine: ['g6'], alternatives: [], refutation: [] });
  });

  it('should have no refutation when my move ended the game', () => {
    const facts = mistakeFacts({
      side: 'black',
      epd: BEFORE,
      moveUci: 'd8d1',
      before: { depth: 16, lines: [{ score: { cp: 0 }, pv: ['d8d1'] }] },
      after: undefined,
    });

    expect(facts).toEqual({ bestLine: ['Rxd1#'], alternatives: [], refutation: [] });
  });

  it('should have no refutation for a move it cannot play', () => {
    const facts = mistakeFacts({
      side: 'black',
      epd: BEFORE,
      moveUci: 'a1a8',
      before: { depth: 16, lines: [{ score: { cp: 0 }, pv: ['g7g6'] }] },
      after: { score: { cp: 0 }, pv: ['h2h3'] },
    });

    expect(facts).toEqual({ bestLine: ['g6'], alternatives: [], refutation: [] });
  });

  it('should know nothing without engine lines', () => {
    const facts = mistakeFacts({
      side: 'black',
      epd: BEFORE,
      moveUci: 'h7h6',
      before: { depth: 16, lines: [] },
      after: { score: { cp: 0 }, pv: ['h2h3'] },
    });

    expect(facts).toEqual({ bestLine: [], alternatives: [], refutation: ['h3'] });
  });

  it('should cut the best line at 8 plies and the refutation at 6', () => {
    const line = ['h2h3', 'g7g6', 'g2g3', 'f7f6', 'f2f3', 'g8g7', 'g1g2', 'g7f7', 'g2f2'];
    const facts = mistakeFacts({
      side: 'black',
      epd: BEFORE,
      moveUci: 'h7h6',
      before: { depth: 16, lines: [{ score: { cp: 0 }, pv: ['h7h6', ...line] }] },
      after: { score: { cp: 0 }, pv: line },
    });

    expect(facts).toEqual({
      bestLine: ['h6', 'h3', 'g6', 'g3', 'f6', 'f3', 'Kg7', 'Kg2'],
      alternatives: [],
      refutation: ['h3', 'g6', 'g3', 'f6', 'f3', 'Kg7'],
    });
  });
});
