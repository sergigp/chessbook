import type { GameId } from '../games/game-id';
import type { GameSummary } from '../games/game-summary';
import type { AnalysisSummary } from './analysis-summary';
import { ANALYSIS_VERSION, backlogSince } from './analysis-version';
import { needsWork } from './needs-work';

/**
 * Games to analyse, in order: the requested ones (earliest request first), then those played in the backlog window
 * (newest first). A game needs analysis without one of the current version, while queued or interrupted, or an hour
 * after a failure.
 */
export function analysisQueue(
  games: readonly Pick<GameSummary, 'id' | 'playedAt'>[],
  summaries: ReadonlyMap<GameId, AnalysisSummary>,
  now: Date,
): GameId[] {
  const pending = games.filter((game) => needsAnalysis(summaries.get(game.id), now));
  const requested = pending
    .flatMap((game) => {
      const requestedAt = summaries.get(game.id)?.requestedAt;
      return requestedAt === undefined ? [] : [{ id: game.id, requestedAt }];
    })
    .toSorted((a, b) => a.requestedAt.localeCompare(b.requestedAt))
    .map(({ id }) => id);
  const first = new Set(requested);
  const since = backlogSince(now.getTime());
  const backlog = pending
    .filter((game) => !first.has(game.id) && new Date(game.playedAt).getTime() >= since)
    .toSorted((a, b) => b.playedAt.localeCompare(a.playedAt) || b.id.localeCompare(a.id))
    .map((game) => game.id);
  return [...requested, ...backlog];
}

function needsAnalysis(summary: AnalysisSummary | undefined, now: Date): boolean {
  return needsWork(summary?.version === ANALYSIS_VERSION ? summary : undefined, now.getTime());
}
