import type { Epd } from '@chessbook/domain/chess/epd';
import { playUci } from '@chessbook/domain/chess/position';
import { formatSansFrom } from './move-notation';

/** Plies of an engine line shown by default. */
const SHOWN_PLIES = 8;

/**
 * Numbered SAN of `pv` from `epd`, at most `maxPlies`: `2…d5 3.exd5 Qxd5`. `startPly` = plies played before `epd`
 * (0 = initial position). Stops at the first illegal move.
 */
export function formatEngineLine(epd: Epd, pv: readonly string[], startPly: number, maxPlies = SHOWN_PLIES): string {
  return formatSansFrom(startPly, sansOf(epd, pv.slice(0, maxPlies)));
}

/** SAN of the moves from `epd`, up to the first illegal one. */
function sansOf(epd: Epd, [uci, ...rest]: readonly string[]): string[] {
  const played = uci === undefined ? undefined : playUci(epd, uci);
  return played ? [played.san, ...sansOf(played.epdAfter, rest)] : [];
}
