import { describe, expect, it } from 'vitest';
import { aGameAnalysis } from '../test-support/factories';
import { evalGraphShape } from './eval-graph';

describe('eval graph shape', () => {
  it("should draw White's area, the cursor and a dot after each flagged move", () => {
    const { flagged } = aGameAnalysis().result!;
    const positions = [50, 75, 75, 25].map((winWhite) => ({ score: { cp: 0 }, winWhite }));

    expect(evalGraphShape(positions, flagged, 1)).toEqual({
      lastPly: 3,
      area: '0,100 0,50 200,25 400,25 600,75 600,100',
      cursorX: 200,
      dots: [{ ply: 3, classification: 'blunder', label: '2. Bc4 blunder', left: 100, top: 75 }],
    });
  });

  it('should keep a one-position graph wide and put an unscored dot in the middle', () => {
    const [flag] = aGameAnalysis().result!.flagged;

    expect(evalGraphShape([{ score: { cp: 0 }, winWhite: 50 }], [{ ...flag!, ply: 0 }], 0)).toEqual({
      lastPly: 1,
      area: '0,100 0,50 600,100',
      cursorX: 0,
      dots: [{ ply: 1, classification: 'blunder', label: '1. Bc4 blunder', left: 100, top: 50 }],
    });
  });
});
