import { describe, expect, it } from 'vitest';
import { aGameAnalysis } from '../test-support/factories';
import { accuracyLine } from './review-counts';

const RESULT = aGameAnalysis().result!;

describe('accuracyLine', () => {
  it('should format the accuracy line', () => {
    expect(accuracyLine({ ...RESULT, accuracy: { white: 90.8, black: 89 } }, 'white', 'A_R_S_H_O')).toBe(
      'Accuracy 90.8% you 89.0% A_R_S_H_O',
    );
  });

  it('should put my accuracy first as Black', () => {
    expect(accuracyLine({ ...RESULT, accuracy: { white: 90.8, black: 89 } }, 'black', 'rival')).toBe(
      'Accuracy 89.0% you 90.8% rival',
    );
  });
});
