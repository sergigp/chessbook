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
