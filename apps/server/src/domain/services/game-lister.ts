import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import { isMyGame, myOutcome, opponentOf, type Game } from '../games/game';
import { pliesOf } from '../games/game-plies';
import { offBookOf } from '../games/game-review';
import { settingsOrDefaults } from '../settings/stored-settings';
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
  return {
    list: async () => {
      const settings = settingsOrDefaults(await deps.settings.get());
      return (await deps.games.list())
        .filter((game) => isMyGame(game, settings))
        .toSorted((a, b) => b.playedAt.localeCompare(a.playedAt) || b.id.localeCompare(a.id))
        .map((game) => toListItem(game, deps.openingBook));
    },
  };
}

function toListItem(game: Game, openingBook: OpeningBook): GameListItem {
  const plies = pliesOf(game.pgn);
  const opponent = opponentOf(game);
  return {
    gameId: game.id,
    source: game.source,
    url: game.url,
    playedAt: game.playedAt,
    mySide: game.mySide,
    opponent: opponent.name,
    opponentRating: opponent.rating,
    result: myOutcome(game),
    openingName: openingBook.nameAlong(plies.map((move) => move.epdAfter))?.name,
    moves: plies.map((move) => move.uci),
    sanMoves: plies.map((move) => move.san),
    offBook: offBookOf(game.review, plies),
  };
}
