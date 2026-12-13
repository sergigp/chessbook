import type { Epd } from '@chessbook/domain/chess/epd';
import type { Side } from '@chessbook/domain/chess/side';
import type { GameSourceName } from '@chessbook/domain/games/game-source';
import { lichessAnalysisUrl } from './lichess-analysis';

/** The site's analysis board at `epd`, flipped for Black: chess.com `analysis?fen=`, Lichess `analysis/standard/`. */
export function siteAnalysisUrl(source: GameSourceName, epd: Epd, side: Side): string {
  const flipped = side === 'black';
  if (source === 'lichess') return `${lichessAnalysisUrl(epd)}${flipped ? '?color=black' : ''}`;
  return `https://www.chess.com/analysis?fen=${encodeURIComponent(`${epd} 0 1`)}${flipped ? '&flip=true' : ''}`;
}
