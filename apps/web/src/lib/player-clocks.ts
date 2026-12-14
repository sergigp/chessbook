import type { Side } from '@chessbook/domain/chess/side';
import type { ClockControl } from '@chessbook/domain/games/clock-control';
import type { PlyClock } from '@chessbook/domain/games/ply-clock';

export interface PlayerClocks {
  readonly white?: number | undefined;
  readonly black?: number | undefined;
  /** spent on the latest move shown when it is mine */
  readonly mySpent?: number | undefined;
}

/** Clocks at `ply` game plies played: each side's after its latest move, else the base time. */
export function playerClocks(
  clocks: readonly PlyClock[] | undefined,
  control: ClockControl | undefined,
  ply: number,
  mySide: Side,
): PlayerClocks {
  return {};
}
