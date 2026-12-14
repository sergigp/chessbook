import type { ClockControl } from '@chessbook/domain/games/clock-control';
import { round1 } from '@chessbook/domain/games/round1';

export interface MoveClock {
  /** seconds left after the move */
  readonly clock?: number | undefined;
  /** seconds spent on the move */
  readonly spent?: number | undefined;
}

/**
 * Clock of the move made at `ply` (0-based) from the `%clk` readings (keyed by plies played): time spent = clock
 * before (after the same player's previous move, or the base time for their first one) − clock after + increment;
 * unknown when negative or not derivable.
 */
export function moveClock(
  clocks: ReadonlyMap<number, number>,
  ply: number,
  control: ClockControl | undefined,
): MoveClock {
  const clock = clocks.get(ply + 1);
  if (clock === undefined) return {};
  const before = ply >= 2 ? clocks.get(ply - 1) : control?.baseSeconds;
  if (before === undefined) return { clock };
  const spent = before - clock + (control?.incrementSeconds ?? 0);
  return spent >= 0 ? { clock, spent: round1(spent) } : { clock };
}
