import type { AnalysisStatus } from '@chessbook/domain/games/analysis-status';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { GameId } from '../games/game-id';

/** A game's analysis as stored: its state in the queue and, once done, the result. */
export interface StoredAnalysis {
  readonly gameId: GameId;
  /** `ANALYSIS_VERSION` that produced (or will produce) it */
  readonly version: number;
  readonly status: AnalysisStatus;
  /** set when the user asked for it: analysed before the backlog, earliest request first */
  readonly requestedAt?: string | undefined;
  readonly updatedAt: string;
  readonly error?: string | undefined;
  readonly result?: GameAnalysisResult | undefined;
}
