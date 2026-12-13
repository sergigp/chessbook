import type { CoachGame } from './coach-game';

/** `4s`, `38s`, `2m05s` */
export function formatSeconds(seconds: number): string {
  const s = Math.max(0, seconds);
  if (s < 60) return `${Math.round(s)}s`;
  return `${Math.floor(s / 60)}m${String(Math.floor(s % 60)).padStart(2, '0')}s`;
}

/** `10+0 (10 min/side)`, `30s+0 (30s/side)`, '' without a clock. */
export function timeControlPhrase(control: CoachGame['control']): string {
  if (!control) return '';
  const { baseSeconds: base, incrementSeconds: inc } = control;
  if (base >= 60 && base % 60 === 0) return `${base / 60}+${inc} (${base / 60} min/side)`;
  return `${base}s+${inc} (${base}s/side)`;
}

/** ` (took 1m20s, a long think)` for a flagged move with clock data, else ''. */
export function timeNote(
  spent: number | undefined,
  clock: number | undefined,
  averageSpent: number | undefined,
): string {
  if (spent === undefined) return '';
  const pace = paceOf(spent, clock, averageSpent);
  const lowClock = clock !== undefined && clock <= 30 ? `; only ${formatSeconds(clock)} left on the clock` : '';
  return ` (took ${formatSeconds(spent)}${pace ? `, ${pace}` : ''}${lowClock})`;
}

/** How the think time compares: quick with a comfortable clock, or against the game's average. */
function paceOf(spent: number, clock: number | undefined, averageSpent: number | undefined): string | undefined {
  if (spent <= 10 && (clock === undefined || clock > 30)) return 'played quickly';
  if (!averageSpent || averageSpent <= 0) return undefined;
  if (spent >= Math.max(3 * averageSpent, averageSpent + 20)) return 'a long think';
  return spent <= 0.3 * averageSpent ? 'played quickly' : undefined;
}
