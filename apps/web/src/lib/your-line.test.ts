import { describe, expect, it } from 'vitest';
import type { Uci } from '@chessbook/domain/chess/uci';
import { aGameAnalysis } from '../test-support/factories';
import { yourLineTitle, yourLineVerdict, type YourLineInput } from './your-line';

const MOVES = ['e2e4', 'e7e5', 'f1c4'] as Uci[];
const SANS = ['e4', 'e5', 'Bc4'];
const RESULT = aGameAnalysis().result!;

describe('your line', () => {
  it('should title my move with the game move and its glyph', () => {
    expect([
      yourLineTitle(MOVES, SANS, RESULT.moves, { fromPly: 2, moves: ['g1f3' as Uci] }),
      yourLineTitle(MOVES, SANS, RESULT.moves, { fromPly: 3, moves: ['b8c6' as Uci] }),
    ]).toEqual(['2. Nf3 instead of 2. Bc4??', '2… Nc6']);
  });

  it('should title the game move without a glyph if it was not flagged or not analysed', () => {
    expect([
      yourLineTitle(MOVES, SANS, RESULT.moves, { fromPly: 0, moves: ['d2d4' as Uci] }),
      yourLineTitle(MOVES, SANS, undefined, { fromPly: 2, moves: ['g1f3' as Uci] }),
      yourLineTitle(MOVES, SANS, [], { fromPly: 2, moves: ['g1f3' as Uci] }),
    ]).toEqual(['1. d4 instead of 1. e4', '2. Nf3 instead of 2. Bc4', '2. Nf3 instead of 2. Bc4']);
  });

  it('should word good moves and inaccuracies', () => {
    expect([0, -60].map((cp) => yourLineVerdict(input('d2d4', { firstMoveScore: { cp } })))).toEqual([
      { kind: 'graded', grade: 'good', text: 'Good move. Keeps 0.0; the game move dropped to −2.5.' },
      { kind: 'graded', grade: 'inaccuracy', text: 'Inaccuracy. Drops to −0.6; the game move dropped to −2.5.' },
    ]);
  });

  it("should grade Black's move from Black's side and say the game move kept its eval if it was not flagged", () => {
    expect(
      yourLineVerdict(
        input('c7c5', { variation: { fromPly: 1, moves: ['c7c5' as Uci] }, firstMoveScore: { cp: 300 } }),
      ),
    ).toEqual({ kind: 'graded', grade: 'mistake', text: 'Mistake. Drops to +3.0; the game move kept +0.4.' });
  });

  it("should grade a move after the game's last move without the game move", () => {
    const positions = RESULT.positions.map((position, index) =>
      index === 3 ? { ...position, bestUci: 'b8c6' as Uci } : position,
    );

    expect(
      yourLineVerdict(
        input('b8c6', { result: { ...RESULT, positions }, variation: { fromPly: 3, moves: ['b8c6' as Uci] } }),
      ),
    ).toEqual({ kind: 'graded', grade: 'best', text: 'Best move. Keeps −2.5.' });
  });

  it('should grade my move against the stored best score', () => {
    const grades = [-250, 0].map((cp) => yourLineVerdict(input('d2d4', { firstMoveScore: { cp } })));

    expect(grades.map((verdict) => verdict.kind === 'graded' && verdict.grade)).toEqual(['mistake', 'good']);
  });

  it('should word kept and dropped evals', () => {
    expect([yourLineVerdict(input('g1f3')), yourLineVerdict(input('d2d4', { firstMoveScore: { cp: -250 } }))]).toEqual([
      { kind: 'graded', grade: 'best', text: 'Best move. Keeps +0.4; the game move dropped to −2.5.' },
      { kind: 'graded', grade: 'mistake', text: 'Mistake. Drops to −2.5; the game move dropped to −2.5.' },
    ]);
  });

  it('should be checking without a score and unavailable without an engine', () => {
    expect([
      yourLineVerdict(input('d2d4')),
      yourLineVerdict(input('d2d4', { engineAvailable: false })),
      yourLineVerdict(input('d2d4', { result: undefined })),
    ]).toEqual([{ kind: 'checking' }, { kind: 'unavailable' }, { kind: 'unknown' }]);
  });
});

function input(uci: string, overrides: Partial<YourLineInput> = {}): YourLineInput {
  return {
    moves: MOVES,
    result: RESULT,
    variation: { fromPly: 2, moves: [uci as Uci] },
    firstMoveScore: undefined,
    engineAvailable: true,
    ...overrides,
  };
}
