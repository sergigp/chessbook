import { z } from 'zod';
import { AnalysisStatus } from '@chessbook/domain/games/analysis-status';
import { ErrorCounts } from '@chessbook/domain/games/error-counts';
import { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { AnalysisSummary } from '../../domain/analysis/analysis-summary';
import type { StoredAnalysis } from '../../domain/analysis/stored-analysis';
import { GameId } from '../../domain/games/game-id';
import type { Database } from '../shared/database';
import type { DatabaseSchema } from '../shared/database-schema';

export interface GameAnalysisRepository {
  find(gameId: GameId): Promise<StoredAnalysis | undefined>;
  /** Every stored analysis without its plies. */
  summaries(): Promise<AnalysisSummary[]>;
  /** Inserts or replaces the game's analysis. */
  save(analysis: StoredAnalysis): Promise<void>;
}

const Counts = z.object({ white: ErrorCounts, black: ErrorCounts });

export function createSqliteGameAnalysisRepository(db: Database): GameAnalysisRepository {
  return {
    find: async (gameId) => {
      const row = await db.selectFrom('game_analysis').selectAll().where('game_id', '=', gameId).executeTakeFirst();
      return row && toStored(row);
    },
    summaries: async () => {
      const rows = await db
        .selectFrom('game_analysis')
        .select([
          'game_id',
          'version',
          'status',
          'requested_at',
          'updated_at',
          'accuracy_white',
          'accuracy_black',
          'counts_json',
        ])
        .execute();
      return rows.map((row) => ({
        ...head(row),
        ...(row.accuracy_white !== null &&
          row.accuracy_black !== null && { accuracy: { white: row.accuracy_white, black: row.accuracy_black } }),
        ...(row.counts_json !== null && { counts: Counts.parse(JSON.parse(row.counts_json)) }),
      }));
    },
    save: async (analysis) => {
      const row = toRow(analysis);
      await db
        .insertInto('game_analysis')
        .values(row)
        .onConflict((conflict) => conflict.column('game_id').doUpdateSet(row))
        .execute();
    },
  };
}

type HeadRow = Pick<DatabaseSchema['game_analysis'], 'game_id' | 'version' | 'status' | 'requested_at' | 'updated_at'>;

function head(row: HeadRow) {
  return {
    gameId: GameId.parse(row.game_id),
    version: row.version,
    status: AnalysisStatus.parse(row.status),
    requestedAt: row.requested_at ?? undefined,
    updatedAt: row.updated_at,
  };
}

function toStored(row: DatabaseSchema['game_analysis']): StoredAnalysis {
  return {
    ...head(row),
    error: row.error ?? undefined,
    result: row.result_json === null ? undefined : GameAnalysisResult.parse(JSON.parse(row.result_json)),
  };
}

function toRow(analysis: StoredAnalysis): DatabaseSchema['game_analysis'] {
  const { result } = analysis;
  return {
    game_id: analysis.gameId,
    version: analysis.version,
    status: analysis.status,
    requested_at: analysis.requestedAt ?? null,
    updated_at: analysis.updatedAt,
    error: analysis.error ?? null,
    accuracy_white: result?.accuracy.white ?? null,
    accuracy_black: result?.accuracy.black ?? null,
    counts_json: result ? JSON.stringify(result.counts) : null,
    result_json: result ? JSON.stringify(result) : null,
  };
}
