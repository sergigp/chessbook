import { describe, expect, it } from 'vitest';
import {
  alternativesLabel,
  classificationPhrase,
  countLabel,
  criticalityNote,
  flaggedLabel,
  formatAccuracy,
  numberedLine,
  pieceOfSan,
} from './analysis-labels';

describe('analysis labels', () => {
  it('should number a line from a White or a Black move', () => {
    expect([numberedLine(['O-O', 'Nf3', 'Nc6'], 19), numberedLine(['e4', 'e5'], 0)]).toEqual([
      '10…O-O 11.Nf3 Nc6',
      '1.e4 e5',
    ]);
  });

  it('should name the moved piece', () => {
    expect(['O-O', 'Nf3', 'exd5', 'Qxf7#', 'e8=Q'].map(pieceOfSan)).toEqual([
      'King',
      'Knight',
      'Pawn',
      'Queen',
      'Pawn',
    ]);
  });

  it('should label a flagged move with the evaluation before and after it', () => {
    const flag = { ply: 1, classification: 'blunder', winBefore: 52.4, winAfter: 34.1 } as Parameters<
      typeof flaggedLabel
    >[0];
    const at = (score: { cp: number } | { mate: number }) => ({ score, winWhite: 50 });

    expect([
      flaggedLabel(flag, [at({ cp: 20 }), at({ cp: 80 }), at({ cp: -230 })]),
      flaggedLabel(flag, [at({ cp: 20 }), at({ cp: 120 }), at({ mate: -2 })]),
    ]).toEqual(['blunder +0.8 → −2.3', 'blunder +1.2 → −M2']);
  });

  it('should label a flagged move with its win % drop when a position has no score', () => {
    const flag = { ply: 1, classification: 'blunder', winBefore: 52.4, winAfter: 34.1 } as Parameters<
      typeof flaggedLabel
    >[0];

    expect(
      flaggedLabel(flag, [
        { score: { cp: 20 }, winWhite: 50 },
        { score: { cp: 80 }, winWhite: 55 },
      ]),
    ).toBe('blunder −18.3');
  });

  it('should format accuracies and counts', () => {
    expect([
      formatAccuracy(91),
      formatAccuracy(85.46),
      countLabel(1, 'Blunder', 'Blunders'),
      countLabel(2, 'Blunder', 'Blunders'),
    ]).toEqual(['91%', '85.5%', '1 Blunder', '2 Blunders']);
  });

  it('should note how critical the best move was', () => {
    expect((['only-move', 'clearly-best', undefined] as const).map(criticalityNote)).toEqual([
      ' (the only good move)',
      ' (clearly best)',
      '',
    ]);
  });

  it('should list the close alternatives with their win %', () => {
    expect([
      alternativesLabel([
        { san: 'Nf3', winPercent: 55 },
        { san: 'd4', winPercent: 52.5 },
      ]),
      alternativesLabel([]),
    ]).toEqual(['Nf3 (55%), d4 (52.5%)', '']);
  });

  it('should phrase each classification', () => {
    expect((['best', 'good', 'inaccuracy', 'mistake', 'blunder'] as const).map(classificationPhrase)).toEqual([
      'best',
      'good',
      'an inaccuracy',
      'a mistake',
      'a blunder',
    ]);
  });
});
