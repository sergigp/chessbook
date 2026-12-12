import { describe, expect, it } from 'vitest';
import { Epd } from '@chessbook/domain/chess/epd';
import { epdAfter } from '../test-support/factories';
import { mistakeReason, mistakeReasonText, type MistakeReason, type MistakeReasonInput } from './mistake-reason';

/** my rook on d8 takes what stands on d2 once White moves the king */
const hanging = (piece: string) => anInput({ epd: epd(`3r3k/8/8/8/8/8/3${piece}4/7K`), refutation: ['d8d2'] });
/** White's knight is loose and Qxd8 wins a rook */
const bothWays = epd('3r3k/8/8/Q7/8/8/3N4/7K');

describe('mistake reason', () => {
  it('should say a move allows mate', () => {
    expect([
      mistakeReason(anInput({ refutationScore: { mate: -2 } })),
      mistakeReason(anInput({ side: 'black', refutationScore: { mate: 3 } })),
    ]).toEqual([
      { kind: 'allows-mate', moves: 2 },
      { kind: 'allows-mate', moves: 3 },
    ]);
  });

  it('should say a move missed a mate', () => {
    expect(mistakeReason(anInput({ bestScore: { mate: 3 } }))).toEqual({ kind: 'missed-mate', moves: 3 });
  });

  it('should prefer allowing mate over a missed mate', () => {
    const input = anInput({ refutationScore: { mate: -1 }, bestScore: { mate: 3 } });

    expect(mistakeReason(input)).toEqual({ kind: 'allows-mate', moves: 1 });
  });

  it('should name the queen, a rook, a knight and a bishop lost', () => {
    expect(['Q', 'R', 'N', 'B'].map((piece) => mistakeReason(hanging(piece)))).toEqual([
      { kind: 'loses', piece: 'queen' },
      { kind: 'loses', piece: 'rook' },
      { kind: 'loses', piece: 'knight' },
      { kind: 'loses', piece: 'bishop' },
    ]);
  });

  it('should name the exchange lost', () => {
    const input = anInput({ epd: epd('3r3k/8/8/3b4/8/8/8/3R3K'), moveUci: 'd1d5', refutation: ['d8d5'] });

    expect(mistakeReason(input)).toEqual({ kind: 'loses', piece: 'exchange' });
  });

  it('should name one or two pawns lost', () => {
    const two = anInput({ epd: epd('3r3k/8/8/8/3P4/8/3P4/7K'), refutation: ['d8d4', 'g1f1', 'd4d2'] });

    expect([mistakeReason(hanging('P')), mistakeReason(two)]).toEqual([
      { kind: 'loses', piece: 'pawn' },
      { kind: 'loses', piece: 'two pawns' },
    ]);
  });

  it('should name a bishop lost with a pawn', () => {
    const input = anInput({ epd: epd('3r3k/8/8/8/3P4/8/3B4/7K'), refutation: ['d8d4', 'g1f1', 'd4d2'] });

    expect(mistakeReason(input)).toEqual({ kind: 'loses', piece: 'bishop' });
  });

  it('should say material if no piece fits', () => {
    // my knight for two pawns
    const input = anInput({
      epd: epd('3r3k/8/8/2p5/8/1p6/3N4/7K'),
      moveUci: 'd2b3',
      refutation: ['h8g8', 'b3c5', 'd8c8', 'h1g1', 'c8c5'],
    });

    expect(mistakeReason(input)).toEqual({ kind: 'loses', piece: 'material' });
  });

  it('should say a move missed winning a rook', () => {
    const input = anInput({ epd: epd('3r3k/8/8/8/8/8/8/3Q3K'), bestLine: ['d1d8'] });

    expect(mistakeReason(input)).toEqual({ kind: 'missed-win', piece: 'rook' });
  });

  it('should prefer a loss over a missed win', () => {
    const input = anInput({ epd: bothWays, refutation: ['d8d2'], bestLine: ['a5d8'] });

    expect(mistakeReason(input)).toEqual({ kind: 'loses', piece: 'knight' });
  });

  it('should ignore a missed win my move also gets', () => {
    const input = anInput({ epd: bothWays, moveUci: 'a5d8', bestLine: ['a5d8'] });

    expect(mistakeReason(input)).toBeUndefined();
  });

  it('should give no reason if nothing is proven', () => {
    const input = anInput({
      epd: epdAfter('1.e4 e5'),
      moveUci: 'e1e2',
      refutationScore: { cp: -200 },
      refutation: ['d7d5', 'e4d5', 'd8d5'],
      bestScore: { cp: 50 },
      bestLine: ['g1f3'],
    });

    expect(mistakeReason(input)).toBeUndefined();
  });

  it('should word every reason', () => {
    const reasons: readonly MistakeReason[] = [
      { kind: 'allows-mate', moves: 2 },
      { kind: 'missed-mate', moves: 3 },
      { kind: 'loses', piece: 'queen' },
      { kind: 'loses', piece: 'rook' },
      { kind: 'loses', piece: 'knight' },
      { kind: 'loses', piece: 'bishop' },
      { kind: 'loses', piece: 'exchange' },
      { kind: 'loses', piece: 'pawn' },
      { kind: 'loses', piece: 'two pawns' },
      { kind: 'loses', piece: 'material' },
      { kind: 'missed-win', piece: 'exchange' },
    ];

    expect(reasons.map(mistakeReasonText)).toEqual([
      'Allows mate in 2',
      'Missed mate in 3',
      'Loses the queen',
      'Loses a rook',
      'Loses a knight',
      'Loses a bishop',
      'Loses the exchange',
      'Loses a pawn',
      'Loses two pawns',
      'Loses material',
      'Missed winning the exchange',
    ]);
  });
});

/** White moving the king with nothing proven, unless overridden. */
function anInput(overrides: Partial<MistakeReasonInput> = {}): MistakeReasonInput {
  return {
    side: 'white',
    epd: epd('7k/8/8/8/8/8/8/7K'),
    moveUci: 'h1g1',
    refutationScore: undefined,
    refutation: [],
    bestScore: undefined,
    bestLine: [],
    ...overrides,
  };
}

/** White to move on `board`. */
function epd(board: string): Epd {
  return Epd.parse(`${board} w - -`);
}
