import type { ClockControl } from '@chessbook/domain/games/clock-control';
import type { GameEnding } from '@chessbook/domain/games/game-ending';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import { formatGameDate, RESULT_LABELS } from './game-labels';

const ENDING_LABELS: Readonly<Record<GameEnding, string>> = {
  checkmate: 'checkmate',
  resignation: 'resignation',
  time: 'on time',
  abandonment: 'abandonment',
  stalemate: 'stalemate',
  agreement: 'agreement',
  repetition: 'repetition',
  'insufficient-material': 'insufficient material',
  'fifty-move-rule': '50-move rule',
};

/** `Won · resignation · 10 min · Dec 13 · White`, unknown parts left out */
export function gameHeaderLine(game: GameListItem, now: Date): string {
  return [
    RESULT_LABELS[game.result],
    game.ending && ENDING_LABELS[game.ending],
    game.clockControl && clockControlLabel(game.clockControl),
    formatGameDate(game.playedAt, now),
    game.mySide === 'white' ? 'White' : 'Black',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** `10 min`, `3+2`, `30s` */
export function clockControlLabel({ baseSeconds, incrementSeconds }: ClockControl): string {
  if (incrementSeconds > 0) return `${baseSeconds / 60}+${incrementSeconds}`;
  return baseSeconds % 60 === 0 ? `${baseSeconds / 60} min` : `${baseSeconds}s`;
}
