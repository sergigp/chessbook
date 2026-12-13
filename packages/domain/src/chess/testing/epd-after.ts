import type { Epd } from '../epd';
import { START_EPD } from '../epd';
import { playSan } from '../position';

/** Position after a numbered SAN line such as `1.e4 e5 2.Nf3` (tests only). */
export function epdAfter(moves: string): Epd {
  const sans = moves
    .split(/\s+/)
    .map((token) => token.replace(/^\d+\.+(…)?/, ''))
    .filter((san) => san !== '');
  return sans.reduce<Epd>((epd, san) => {
    const played = playSan(epd, san);
    if (!played) throw new Error(`illegal move ${san} in ${moves}`);
    return played.epdAfter;
  }, START_EPD);
}
