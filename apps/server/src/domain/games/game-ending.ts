import type { Epd } from '@chessbook/domain/chess/epd';
import type { GameEnding } from '@chessbook/domain/games/game-ending';
import type { Game } from './game';

/** From the PGN's Termination (Chess.com wording, Lichess "Time forfeit"/"Abandoned"), else the final position and result. */
export function gameEndingOf(game: Pick<Game, 'pgn' | 'result'>, finalEpd: Epd): GameEnding | undefined {
  return undefined;
}
