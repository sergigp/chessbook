import type { AnalysisListSummary } from '@chessbook/domain/games/analysis-list-summary';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import type { GameId } from '../games/game-id';
import { gameEndingOf } from '../games/game-ending';
import { isMyGame, myOutcome, myRatingOf, opponentOf, type Game } from '../games/game';
import { pliesOf, positionAfter } from '../games/game-plies';
import { offBookOf } from '../games/game-review';
import { plyClocksOf } from '../games/ply-clocks';
import { pgnClockControl } from '../pgn/pgn-clocks';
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
  /** analysis summaries of the listed games; none when not given */
  readonly analyses?: ((games: readonly Game[]) => Promise<ReadonlyMap<GameId, AnalysisListSummary>>) | undefined;
}): GameLister {
  return {
    list: async () => {
      const settings = settingsOrDefaults(await deps.settings.get());
      const games = (await deps.games.list())
        .filter((game) => isMyGame(game, settings))
        .toSorted((a, b) => b.playedAt.localeCompare(a.playedAt) || b.id.localeCompare(a.id));
      const analyses = (await deps.analyses?.(games)) ?? new Map<GameId, AnalysisListSummary>();
      return games.map((game) => toListItem(game, deps.openingBook, analyses.get(game.id)));
    },
  };
}

function toListItem(game: Game, openingBook: OpeningBook, analysis: AnalysisListSummary | undefined): GameListItem {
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
    myRating: myRatingOf(game),
    clockControl: pgnClockControl(game.pgn),
    clocks: plyClocksOf(game.pgn, plies.length),
    ending: gameEndingOf(game, positionAfter(plies, plies.length)),
    result: myOutcome(game),
    openingName: openingBook.nameAlong(plies.map((move) => move.epdAfter))?.name,
    moves: plies.map((move) => move.uci),
    sanMoves: plies.map((move) => move.san),
    offBook: offBookOf(game.review, plies),
    ...(analysis && { analysis }),
  };
}
