import type { PracticeOverview } from '@chessbook/domain/practice/practice-overview';

/** "Daily goal reached · 3-day streak" / "4 of 10 moves practised today · 0-day streak" */
export function todayLine(overview: PracticeOverview | undefined): string {
  const { practicedToday, dailyGoal, streak } = overview ?? { practicedToday: 0, dailyGoal: 10, streak: 0 };
  const today =
    practicedToday >= dailyGoal ? 'Daily goal reached' : `${practicedToday} of ${dailyGoal} moves practised today`;
  return `${today} · ${streak}-day streak`;
}
