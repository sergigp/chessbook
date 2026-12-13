import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import type { GameRepository } from '../../infrastructure/repositories/sqlite-game-repository';
import type { SettingsRepository } from '../../infrastructure/repositories/sqlite-settings-repository';
import type { OpeningBook } from '../../infrastructure/repositories/tsv-opening-book';

export interface GameLister {
  /** Every stored game of the configured usernames, newest first, with where it left its repertoire. */
  list(): Promise<GameListItem[]>;
}

export function createGameLister(deps: {
  readonly games: GameRepository;
  readonly settings: SettingsRepository;
  readonly openingBook: OpeningBook;
}): GameLister {
  return { list: async () => [] };
}
