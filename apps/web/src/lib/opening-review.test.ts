import { RepertoireSummary } from '@chessbook/domain/repertoire/repertoire-summary';
import { describe, expect, it } from 'vitest';
import { openingReview } from './opening-review';

const NOW = new Date('2026-12-13T10:00:00.000Z');

function repertoire(side: 'white' | 'black', dueCount: number, savedCount = 10): RepertoireSummary {
  return RepertoireSummary.parse({ id: `r-${side}-${dueCount}`, name: side, side, mastery: 0, savedCount, dueCount });
}

const overview = { dueCount: 0, practicedToday: 0, dailyGoal: 10, streak: 0 };

describe('openingReview', () => {
  it('should split due moves by side', () => {
    const list = [repertoire('white', 50), repertoire('black', 39), repertoire('white', 4)];

    expect(openingReview(list, { ...overview, dueCount: 93 }, NOW)).toEqual({
      kind: 'due',
      due: 93,
      white: 54,
      black: 39,
    });
  });

  it('should be caught up with the next due time', () => {
    const nextDueAt = '2026-12-15T10:00:00.000Z';

    expect(openingReview([repertoire('white', 0)], { ...overview, nextDueAt }, NOW)).toEqual({
      kind: 'caught-up',
      nextDue: 'in 2 days',
    });
  });

  it('should be empty without saved moves', () => {
    expect(openingReview([repertoire('white', 0, 0)], overview, NOW)).toEqual({ kind: 'empty' });
  });
});
