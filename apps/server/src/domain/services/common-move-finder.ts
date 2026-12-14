import { Result } from 'better-result';
import type { Epd } from '@chessbook/domain/chess/epd';
import type { Line } from '@chessbook/domain/chess/line';
import type { CommonMove } from '@chessbook/domain/explorer/common-move';
import { totalGames } from '@chessbook/domain/explorer/results';
import type { ExplorerClient, ExplorerRequest } from '../../infrastructure/repositories/lichess-explorer-client';
import type { SettingsRepository } from '../../infrastructure/repositories/sqlite-settings-repository';
import type { TimeBudget } from '../../infrastructure/shared/time-budget';
import type { ExplorerPosition } from '../explorer/explorer-position';
import { walkLine } from '../explorer/line-walk';
import { ratingBandFor, type RatingBand } from '../explorer/rating-band';
import type { IllegalLine } from '../repertoire/errors';
import { settingsOrDefaults } from '../settings/stored-settings';

export interface CommonMoveFinderDeps {
  readonly explorer: ExplorerClient;
  readonly settings: SettingsRepository;
  /** How long a request waits for the network before answering with what is cached. */
  readonly budget: TimeBudget;
}

export interface CommonMoves {
  /** most played first, only moves with games */
  readonly moves: CommonMove[];
  /** not cached and not fetched within the budget; fetching in the background */
  readonly pending: boolean;
}

export interface CommonMoveFinder {
  /** Band explorer moves at the position reached by `line`: cache first, then Lichess within the budget. */
  find(line: Line): Promise<Result<CommonMoves, IllegalLine>>;
}

export function createCommonMoveFinder(deps: CommonMoveFinderDeps): CommonMoveFinder {
  return {
    find: (line) =>
      Result.gen(async function* () {
        const { epd } = yield* walkLine(line);
        const band = ratingBandFor(settingsOrDefaults(await deps.settings.get()));
        const position = await loadPosition(deps, epd, band);
        if (position) return Result.ok({ moves: commonMoves(position), pending: false });
        const request: ExplorerRequest = { source: 'lichess', epd, band };
        deps.explorer.prefetch([request]);
        return Result.ok({ moves: [], pending: deps.explorer.isPending(request) });
      }),
  };
}

/** The cached answer, else Lichess's if it comes within the budget. */
async function loadPosition(
  deps: CommonMoveFinderDeps,
  epd: Epd,
  band: RatingBand,
): Promise<ExplorerPosition | undefined> {
  const cached = await deps.explorer.lichess(epd, band, { cacheOnly: true });
  return cached ?? deps.budget.within(deps.explorer.lichess(epd, band));
}

function commonMoves(position: ExplorerPosition): CommonMove[] {
  return position.moves
    .map(({ uci, san, results }) => ({ uci, san, games: totalGames(results), results }))
    .filter((move) => move.games > 0)
    .toSorted((a, b) => b.games - a.games);
}
