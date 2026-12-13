import type { AnalysisStatus } from '@chessbook/domain/games/analysis-status';
import type { CoachTextStatus } from '@chessbook/domain/games/coach-text-status';

/** A failed analysis or coach text is tried again after this long. */
export const FAILED_RETRY_MS = 60 * 60_000;

/** Background work as stored (an analysis, a coach text): its state and when it last changed. */
export interface StoredWork {
  readonly status: AnalysisStatus | CoachTextStatus;
  readonly updatedAt: string;
}

/**
 * Whether background work must run: never stored (or stored by another version: pass undefined), still waiting or
 * interrupted, or an hour after a failure.
 */
export function needsWork(stored: StoredWork | undefined, now: number): boolean {
  if (!stored) return true;
  switch (stored.status) {
    case 'queued':
    case 'analysing':
    case 'pending':
    case 'writing':
      return true;
    case 'failed':
      return now - new Date(stored.updatedAt).getTime() >= FAILED_RETRY_MS;
    case 'done':
      return false;
    default: {
      const never: never = stored.status;
      return never;
    }
  }
}
