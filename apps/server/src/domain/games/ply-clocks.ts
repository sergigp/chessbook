import type { PlyClock } from '@chessbook/domain/games/ply-clock';
import { moveClock } from '../analysis/move-clock';
import { pgnClockControl, pgnClocks } from '../pgn/pgn-clocks';

/** `moveClock` of every ply from the PGN's %clk and TimeControl; undefined when no ply has a reading. */
export function plyClocksOf(pgn: string, plyCount: number): PlyClock[] | undefined {
  const readings = pgnClocks(pgn);
  if (readings.size === 0) return undefined;
  const control = pgnClockControl(pgn);
  return Array.from({ length: plyCount }, (_, ply) => moveClock(readings, ply, control));
}
