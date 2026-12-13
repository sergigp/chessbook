import { describe, expect, it } from 'vitest';
import { todayLine } from './today-line';

const overview = { dueCount: 0, practicedToday: 12, dailyGoal: 10, streak: 3 };

describe('todayLine', () => {
  it('should say the goal is reached', () => {
    expect(todayLine(overview)).toBe('Daily goal reached · 3-day streak');
  });

  it('should count moves practised today', () => {
    expect(todayLine({ ...overview, practicedToday: 4, streak: 0 })).toBe(
      '4 of 10 moves practised today · 0-day streak',
    );
  });

  it('should use the defaults without an overview', () => {
    expect(todayLine(undefined)).toBe('0 of 10 moves practised today · 0-day streak');
  });
});
