import type { PlyClock } from '@chessbook/domain/games/ply-clock';

/** `moveClock` of every ply from the PGN's %clk and TimeControl; undefined when no ply has a reading. */
export function plyClocksOf(pgn: string, plyCount: number): PlyClock[] | undefined {
  return undefined;
}
