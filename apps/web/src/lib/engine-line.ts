import type { Epd } from '@chessbook/domain/chess/epd';

/** Plies of an engine line shown by default. */
const SHOWN_PLIES = 8;

/**
 * Numbered SAN of `pv` from `epd`, at most `maxPlies`: `2…d5 3.exd5 Qxd5`. `startPly` = plies played before `epd`
 * (0 = initial position). Stops at the first illegal move.
 */
export function formatEngineLine(epd: Epd, pv: readonly string[], startPly: number, maxPlies = SHOWN_PLIES): string {
  return '';
}
