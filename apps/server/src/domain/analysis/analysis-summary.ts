import type { AnalysisStatus } from '@chessbook/domain/games/analysis-status';
import type { ErrorCounts } from '@chessbook/domain/games/error-counts';
import type { GameId } from '../games/game-id';

/** The stored analysis without its plies, for lists and the queue. */
export interface AnalysisSummary {
  readonly gameId: GameId;
  readonly version: number;
  readonly status: AnalysisStatus;
  readonly requestedAt?: string | undefined;
  readonly updatedAt: string;
  readonly accuracy?: { readonly white: number; readonly black: number } | undefined;
  readonly counts?: { readonly white: ErrorCounts; readonly black: ErrorCounts } | undefined;
}
