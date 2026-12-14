import { describe, expect, it } from 'vitest';
import { aGameAnalysis } from '../test-support/factories';
import { accuracyLine, reviewCounts } from './review-counts';

const RESULT = aGameAnalysis().result!;

describe('review counts', () => {
  it('should count my classifications in singular and plural', () => {
    const counts = { ...RESULT.counts, white: { blunders: 2, mistakes: 1, inaccuracies: 0 } };

    expect(reviewCounts({ ...RESULT, counts }, 'white')).toEqual([
      { label: '2 blunders', classification: 'blunder' },
      { label: '1 mistake', classification: 'mistake' },
      { label: '0 inaccuracies', classification: 'inaccuracy' },
      { label: '1 best', classification: 'best' },
    ]);
  });

  it('should format the accuracy line', () => {
    expect(accuracyLine({ ...RESULT, accuracy: { white: 90.8, black: 89 } }, 'white', 'A_R_S_H_O')).toBe(
      'Accuracy 90.8% you 89.0% A_R_S_H_O',
    );
  });
});
