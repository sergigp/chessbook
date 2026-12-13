import { describe, expect, it } from 'vitest';
import { classify, skillElo, speedOf, thresholdsFor } from './classification';

describe('thresholds', () => {
  it('should be 5, 10 and 15 for a 1500 blitz player', () => {
    expect(thresholdsFor(1500, 'blitz')).toEqual({ inaccuracy: 5, mistake: 10, blunder: 15 });
  });

  it('should scale by skill then by speed', () => {
    expect(thresholdsFor(1176, 'rapid')).toEqual({ inaccuracy: 5.2, mistake: 10.4, blunder: 15.7 });
  });

  it('should clamp the skill factor', () => {
    expect([thresholdsFor(400, 'blitz').mistake, thresholdsFor(3000, 'blitz').mistake]).toEqual([14, 5]);
  });

  it('should keep the defaults without an elo', () => {
    expect(thresholdsFor(undefined, 'unknown')).toEqual({ inaccuracy: 5, mistake: 10, blunder: 15 });
  });
});

describe('classify', () => {
  const thresholds = thresholdsFor(1500, 'blitz');

  it('should call a drop from 46 to 28 a blunder', () => {
    expect(classify(46, 28, false, thresholds)).toBe('blunder');
  });

  it('should classify each band', () => {
    expect([
      classify(50, 39, false, thresholds),
      classify(50, 44, false, thresholds),
      classify(50, 46, false, thresholds),
      classify(50, 46, true, thresholds),
      classify(50, 49, false, thresholds),
    ]).toEqual(['mistake', 'inaccuracy', 'good', 'best', 'best']);
  });

  it('should reach each band at its threshold', () => {
    expect([
      classify(50, 35, false, thresholds),
      classify(50, 40, false, thresholds),
      classify(50, 45, false, thresholds),
      classify(50, 48, false, thresholds),
    ]).toEqual(['blunder', 'mistake', 'inaccuracy', 'best']);
  });
});

describe('speed', () => {
  it('should map Lichess speeds and Chess.com time classes', () => {
    expect(['ultraBullet', 'blitz', 'rapid', 'classical', 'daily', 'correspondence', 'odd'].map(speedOf)).toEqual([
      'bullet',
      'blitz',
      'rapid',
      'classical',
      'correspondence',
      'correspondence',
      'unknown',
    ]);
  });

  it('should map a plain bullet game', () => {
    expect(speedOf('bullet')).toBe('bullet');
  });
});

describe('skill elo', () => {
  const settings = { rating: 1600, ratingSystem: 'lichess' } as const;

  it('should lower my Lichess game rating by 200', () => {
    expect(skillElo('lichess', 1700, settings)).toBe(1500);
  });

  it('should keep my Chess.com game rating', () => {
    expect(skillElo('chesscom', 1176, settings)).toBe(1176);
  });

  it('should fall back to the settings rating', () => {
    expect([
      skillElo('chesscom', undefined, settings),
      skillElo('chesscom', undefined, { ...settings, ratingSystem: 'fide' }),
    ]).toEqual([1400, 1600]);
  });
});
