import { Chess } from 'chessops/chess';
import { parseFen } from 'chessops/fen';
import type { Epd } from './epd';
import { epdToFen } from './epd';

/** How a position ends the game: the side to move is mated, or a draw (stalemate, insufficient material); else undefined. */
export function gameEnd(epd: Epd): 'checkmate' | 'draw' | undefined {
  const setup = parseFen(epdToFen(epd));
  if (setup.isErr) return undefined;
  const position = Chess.fromSetup(setup.value);
  if (position.isErr) return undefined;
  if (position.value.isCheckmate()) return 'checkmate';
  if (position.value.isStalemate() || position.value.isInsufficientMaterial()) return 'draw';
  return undefined;
}
