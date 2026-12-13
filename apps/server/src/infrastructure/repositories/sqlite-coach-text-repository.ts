import { CoachTextStatus } from '@chessbook/domain/games/coach-text-status';
import type { CoachTextSummary } from '../../domain/coach/coach-text-summary';
import type { StoredCoachText } from '../../domain/coach/stored-coach-text';
import { GameId } from '../../domain/games/game-id';
import type { Database } from '../shared/database';
import type { DatabaseSchema } from '../shared/database-schema';

const SUMMARY_PLY = -1;

/** The coach's summary and explanations of each game. */
export interface CoachTextRepository {
  texts(gameId: GameId): Promise<StoredCoachText[]>;
  /** Every stored text of every game without what was written, for the background queue. */
  summaries(): Promise<CoachTextSummary[]>;
  /** Inserts or replaces the text of `gameId` at `ply` (undefined: the summary). */
  saveText(text: StoredCoachText): Promise<void>;
}

export function createSqliteCoachTextRepository(db: Database): CoachTextRepository {
  return {
    texts: async (gameId) =>
      (await db.selectFrom('game_coach_text').selectAll().where('game_id', '=', gameId).orderBy('ply').execute()).map(
        toText,
      ),
    summaries: async () =>
      (
        await db
          .selectFrom('game_coach_text')
          .select(['game_id', 'ply', 'status', 'prompt_version', 'requested_at', 'updated_at'])
          .execute()
      ).map(toSummary),
    saveText: async (text) => {
      const row = toRow(text);
      await db
        .insertInto('game_coach_text')
        .values(row)
        .onConflict((conflict) => conflict.columns(['game_id', 'ply']).doUpdateSet(row))
        .execute();
    },
  };
}
type SummaryRow = Pick<
  DatabaseSchema['game_coach_text'],
  'game_id' | 'ply' | 'status' | 'prompt_version' | 'requested_at' | 'updated_at'
>;

function toSummary(row: SummaryRow): CoachTextSummary {
  return {
    gameId: GameId.parse(row.game_id),
    ply: row.ply === SUMMARY_PLY ? undefined : row.ply,
    status: CoachTextStatus.parse(row.status),
    promptVersion: row.prompt_version,
    requestedAt: row.requested_at ?? undefined,
    updatedAt: row.updated_at,
  };
}

function toText(row: DatabaseSchema['game_coach_text']): StoredCoachText {
  return {
    ...toSummary(row),
    text: row.text ?? undefined,
    model: row.model ?? undefined,
    error: row.error ?? undefined,
  };
}

function toRow(text: StoredCoachText): DatabaseSchema['game_coach_text'] {
  return {
    game_id: text.gameId,
    ply: text.ply ?? SUMMARY_PLY,
    status: text.status,
    text: text.text ?? null,
    model: text.model ?? null,
    prompt_version: text.promptVersion,
    requested_at: text.requestedAt ?? null,
    error: text.error ?? null,
    updated_at: text.updatedAt,
  };
}
