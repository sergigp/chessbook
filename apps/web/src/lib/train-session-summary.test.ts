import { describe, expect, it } from 'vitest';
import { trainPuzzle } from '../test-support/factories';
import { trainSessionSummary } from './train-session-summary';

describe('train session summary', () => {
  it('should compute the accuracy rounded', () => {
    const summary = trainSessionSummary(puzzles(3), [true, true, false]);

    expect([summary.solved, summary.total, summary.accuracy]).toEqual([2, 3, 67]);
  });

  it('should group results by kind in a fixed order', () => {
    const session = (['opening', 'blunder', 'ordinary', 'missed-chance', 'blunder'] as const).map((kind) =>
      trainPuzzle({ kind }),
    );

    expect(trainSessionSummary(session, [true, false, false, true, true]).byKind).toEqual([
      { kind: 'blunder', solved: 1, total: 2 },
      { kind: 'missed-chance', solved: 1, total: 1 },
      { kind: 'ordinary', solved: 0, total: 1 },
      { kind: 'opening', solved: 1, total: 1 },
    ]);
  });

  it('should find the best run of solved positions', () => {
    expect(trainSessionSummary(puzzles(6), [true, true, false, true, true, true]).bestRun).toBe(3);
  });

  it('should give no best run without a solved position', () => {
    expect(trainSessionSummary(puzzles(2), [false, false]).bestRun).toBe(0);
  });

  it('should give an empty session no accuracy', () => {
    expect(trainSessionSummary([], [])).toEqual({ solved: 0, total: 0, accuracy: 0, byKind: [], bestRun: 0 });
  });
});

function puzzles(count: number) {
  return Array.from({ length: count }, () => trainPuzzle());
}
