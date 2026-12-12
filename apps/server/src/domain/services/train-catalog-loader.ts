import type { RepertoireMove } from '@chessbook/domain/repertoire/repertoire-move';
import { RECENT_GAMES } from '@chessbook/domain/train/train-thresholds';
import { isMyGame, type Game } from '../games/game';
import { pliesOf } from '../games/game-plies';
import { settingsOrDefaults } from '../settings/stored-settings';
import { positionsOf } from '../train/position-scores';
import type { EvaluationRepository } from '../../infrastructure/repositories/sqlite-evaluation-repository';
import type { GameRepository } from '../../infrastructure/repositories/sqlite-game-repository';
import type { RepertoireMoveRepository } from '../../infrastructure/repositories/sqlite-repertoire-move-repository';
import type { SettingsRepository } from '../../infrastructure/repositories/sqlite-settings-repository';
import type { TrainLineRepository } from '../../infrastructure/repositories/sqlite-train-line-repository';
import { buildTrainCatalog, type TrainCatalog } from '../train/train-catalog';

export interface TrainCatalogLoaderDeps {
  readonly settings: SettingsRepository;
  readonly games: GameRepository;
  readonly evaluations: EvaluationRepository;
  readonly lines: TrainLineRepository;
  readonly repertoireMoves: RepertoireMoveRepository;
}

export interface TrainCatalogLoader {
  /** Loads the recent games of my usernames, their scores, lines and repertoire moves into a catalog. */
  load(): Promise<TrainCatalog>;
}

export function createTrainCatalogLoader(deps: TrainCatalogLoaderDeps): TrainCatalogLoader {
  return {
    load: async () => {
      const games = await recentGames(deps);
      const epds = [...new Set(games.flatMap((game) => positionsOf(pliesOf(game.pgn))))];
      const [evaluations, lines, repertoireMoves] = await Promise.all([
        deps.evaluations.findMany(epds),
        deps.lines.findMany(epds),
        reviewedMoves(deps.repertoireMoves, games),
      ]);
      return buildTrainCatalog({ games, evaluations, lines, repertoireMoves });
    },
  };
}

/** The most recently played games of my usernames, newest first. */
async function recentGames({ settings, games }: TrainCatalogLoaderDeps): Promise<Game[]> {
  const configured = settingsOrDefaults(await settings.get());
  return (await games.list()).filter((game) => isMyGame(game, configured)).slice(0, RECENT_GAMES);
}

/** Enabled own moves of every repertoire a game's opening mistake was reviewed against. */
async function reviewedMoves(moves: RepertoireMoveRepository, games: readonly Game[]): Promise<RepertoireMove[]> {
  const ids = new Set(games.flatMap(({ review }) => (review?.kind === 'mistake' ? [review.repertoireId] : [])));
  const listed = await Promise.all([...ids].map((id) => moves.listByRepertoire(id)));
  return listed.flat().filter((move) => move.mine && !move.disabled);
}
