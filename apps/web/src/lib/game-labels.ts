import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import type { Settings } from '@chessbook/domain/settings/settings';

export const RESULT_LABELS: Record<GameListItem['result'], string> = { win: 'Won', loss: 'Lost', draw: 'Draw' };

export function gameSiteName(source: GameListItem['source']): string {
  return source === 'lichess' ? 'Lichess' : 'Chess.com';
}

/** `Nov 28` (this year) or `Nov 28, 2025`. */
export function formatGameDate(iso: string, now: Date): string {
  const date = new Date(iso);
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
}

/** `['magnus on Lichess', 'hikaru on Chess.com']`: the accounts my games are synced from. */
export function connectedAccounts(settings: Pick<Settings, 'lichessUsername' | 'chesscomUsername'>): string[] {
  return [
    ...(settings.lichessUsername ? [`${settings.lichessUsername} on Lichess`] : []),
    ...(settings.chesscomUsername ? [`${settings.chesscomUsername} on Chess.com`] : []),
  ];
}
