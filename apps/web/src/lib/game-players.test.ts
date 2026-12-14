import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, Settings } from '@chessbook/domain/settings/settings';
import { aGameListItem } from '../test-support/factories';
import { gamePlayers } from './game-players';

const USERNAMES = Settings.parse({ ...DEFAULT_SETTINGS, lichessUsername: 'hero', chesscomUsername: 'herocc' });

describe('gamePlayers', () => {
  it('should put me on my side with my Lichess username', () => {
    expect(gamePlayers(aGameListItem({ myRating: 1500 }), USERNAMES)).toEqual({
      white: { name: 'hero', rating: 1500, me: true },
      black: { name: 'magnus', rating: 1620, me: false },
    });
  });

  it('should use my Chess.com username on a Chess.com game', () => {
    const game = aGameListItem({ source: 'chesscom', mySide: 'black', myRating: 1480 });

    expect(gamePlayers(game, USERNAMES)).toEqual({
      white: { name: 'magnus', rating: 1620, me: false },
      black: { name: 'herocc', rating: 1480, me: true },
    });
  });

  it('should name me You without a username for the site', () => {
    const game = aGameListItem({ source: 'chesscom', myRating: 1480 });

    expect(gamePlayers(game, { ...USERNAMES, chesscomUsername: undefined }).white).toEqual({
      name: 'You',
      rating: 1480,
      me: true,
    });
  });
});
