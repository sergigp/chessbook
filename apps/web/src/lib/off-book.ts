import type { GameListItem } from '@chessbook/domain/games/game-list-item';

/**
 * "You played 2…e6, repertoire says g6", "Opponent played 2…Bf5, no answer saved", "Left book at 3.Nf3",
 * "Stayed in book", "No White repertoire".
 */
export function offBookText(game: GameListItem): string {
  return '';
}
