import type { Epd } from '@chessbook/domain/chess/epd';
import { sanLine } from '@chessbook/domain/chess/san-line';
import { figurineSan } from './figurine-san';
import { formatSansFrom } from './move-notation';

/** Plies of an engine line shown by default. */
const SHOWN_PLIES = 8;

/**
 * Numbered SAN of `pv` from `epd`, at most `maxPlies`: `2…d5 3.exd5 Qxd5`. `startPly` = plies played before `epd`
 * (0 = initial position). Stops at the first illegal move.
 */
export function formatEngineLine(epd: Epd, pv: readonly string[], startPly: number, maxPlies = SHOWN_PLIES): string {
  return formatSansFrom(startPly, sanLine(epd, pv.slice(0, maxPlies)));
}

/** `formatEngineLine` with piece icons: `13…♛c7 14.♗e2 h5`. */
export function formatFigurineLine(epd: Epd, pv: readonly string[], startPly: number, maxPlies = SHOWN_PLIES): string {
  const sans = sanLine(epd, pv.slice(0, maxPlies));
  return formatSansFrom(
    startPly,
    sans.map((san, index) => figurineSan(san, (startPly + index) % 2 === 0 ? 'white' : 'black')),
  );
}
