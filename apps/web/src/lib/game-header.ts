import type { ClockControl } from '@chessbook/domain/games/clock-control';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';

/** `Won · resignation · 10 min · Dec 13 · White`, unknown parts left out */
export function gameHeaderLine(game: GameListItem, now: Date): string {
  return '';
}

/** `10 min`, `3+2`, `30s` */
export function clockControlLabel(control: ClockControl): string {
  return '';
}
