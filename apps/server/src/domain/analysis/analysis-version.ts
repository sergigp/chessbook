/** Bump when a formula, threshold or depth default changes: stored analyses of another version are redone. */
export const ANALYSIS_VERSION = 1;

/** Games played this recently are analysed without being asked. */
export const ANALYSIS_BACKLOG_DAYS = 60;

/** Start of the backlog window: games played since then are analysed (and coached) without being requested. */
export function backlogSince(now: number): number {
  return now - ANALYSIS_BACKLOG_DAYS * 86_400_000;
}
