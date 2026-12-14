import { Chess } from 'chessops/chess';
import { parseFen } from 'chessops/fen';
import { parsePgn } from 'chessops/pgn';
import { epdToFen, type Epd } from '@chessbook/domain/chess/epd';
import type { GameEnding } from '@chessbook/domain/games/game-ending';
import type { Game } from './game';

/** Matched against the end of a Chess.com `Termination`, or the whole of a Lichess one. */
const TERMINATIONS: readonly (readonly [RegExp, GameEnding])[] = [
  [/insufficient material$/, 'insufficient-material'],
  [/won by resignation$/, 'resignation'],
  [/won on time$|^time forfeit$/, 'time'],
  [/won by abandonment$|^abandoned$/, 'abandonment'],
  [/drawn by agreement$/, 'agreement'],
  [/drawn by repetition$/, 'repetition'],
  [/drawn by stalemate$/, 'stalemate'],
  [/drawn by 50-move rule$/, 'fifty-move-rule'],
];

/** From the PGN's Termination (Chess.com wording, Lichess "Time forfeit"/"Abandoned"), else the final position and result. */
export function gameEndingOf(game: Pick<Game, 'pgn' | 'result'>, finalEpd: Epd): GameEnding | undefined {
  const termination = parsePgn(game.pgn)[0]?.headers.get('Termination')?.trim().toLowerCase() ?? '';
  const stated = TERMINATIONS.find(([pattern]) => pattern.test(termination))?.[1];
  if (stated) return stated;
  const onBoard = endingOnBoard(finalEpd);
  if (onBoard) return onBoard;
  return termination === 'normal' && game.result !== '1/2-1/2' ? 'resignation' : undefined;
}

function endingOnBoard(epd: Epd): GameEnding | undefined {
  const position = parseFen(epdToFen(epd)).chain((setup) => Chess.fromSetup(setup));
  if (position.isErr) return undefined;
  if (position.value.isCheckmate()) return 'checkmate';
  if (position.value.isStalemate()) return 'stalemate';
  return position.value.isInsufficientMaterial() ? 'insufficient-material' : undefined;
}
