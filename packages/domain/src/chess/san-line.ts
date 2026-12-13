import type { Epd } from './epd';
import { playUci } from './position';

/** SAN of the UCI moves from `epd`, up to the first illegal one. */
export function sanLine(epd: Epd, [uci, ...rest]: readonly string[]): string[] {
  const played = uci === undefined ? undefined : playUci(epd, uci);
  return played ? [played.san, ...sanLine(played.epdAfter, rest)] : [];
}
