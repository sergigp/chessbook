import { DEFAULT_SETTINGS, Settings } from '@chessbook/domain/settings/settings';
import { describe, expect, it } from 'vitest';
import { connectedAccounts, formatGameDate, gameSiteName } from './game-labels';

describe('game labels', () => {
  it('should name the sites and dates', () => {
    expect([
      gameSiteName('lichess'),
      gameSiteName('chesscom'),
      formatGameDate('2025-12-09T12:00:00.000Z', new Date('2026-12-13T12:00:00.000Z')),
    ]).toEqual(['Lichess', 'Chess.com', 'Dec 9, 2025']);
  });

  it('should list the connected accounts', () => {
    const settings = Settings.parse({ ...DEFAULT_SETTINGS, lichessUsername: 'ann', chesscomUsername: 'bob' });

    expect(connectedAccounts(settings)).toEqual(['ann on Lichess', 'bob on Chess.com']);
  });
});
