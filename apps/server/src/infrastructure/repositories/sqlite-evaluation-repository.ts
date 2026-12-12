import { Epd } from '@chessbook/domain/chess/epd';
import { Evaluation } from '@chessbook/domain/explorer/evaluation';
import { chunks } from '../shared/chunks';
import type { Clock } from '../shared/clock';
import type { Database } from '../shared/database';
import type { DatabaseSchema } from '../shared/database-schema';

/** Stored engine evaluations by position (`eval_cache`). */
export interface EvaluationRepository {
  find(epd: Epd): Promise<Evaluation | undefined>;
  /** The stored evaluations among these positions. */
  findMany(epds: readonly Epd[]): Promise<ReadonlyMap<Epd, Evaluation>>;
  /** Stores the evaluation, replacing the one stored for the position. */
  save(epd: Epd, evaluation: Evaluation): Promise<void>;
}

/** Keeps each query under SQLite's bound-parameter limit. */
const CHUNK_SIZE = 500;

export function createSqliteEvaluationRepository(db: Database, clock: Clock): EvaluationRepository {
  return {
    find: async (epd) => {
      const row = await db.selectFrom('eval_cache').selectAll().where('epd', '=', epd).executeTakeFirst();
      return row && toEvaluation(row);
    },
    findMany: async (epds) => {
      const rows = await Promise.all(
        chunks(epds, CHUNK_SIZE).map((chunk) =>
          db.selectFrom('eval_cache').selectAll().where('epd', 'in', chunk).execute(),
        ),
      );
      return new Map(rows.flat().map((row) => [Epd.parse(row.epd), toEvaluation(row)]));
    },
    save: async (epd, evaluation) => {
      const row = toRow(epd, evaluation, clock.now());
      await db
        .insertInto('eval_cache')
        .values(row)
        .onConflict((c) => c.column('epd').doUpdateSet(row))
        .execute();
    },
  };
}

function toEvaluation(row: DatabaseSchema['eval_cache']): Evaluation {
  return Evaluation.parse({
    cp: row.cp ?? undefined,
    mate: row.mate ?? undefined,
    depth: row.depth,
    bestUci: row.best_uci ?? undefined,
    source: row.source,
  });
}

function toRow(epd: Epd, evaluation: Evaluation, now: Date): DatabaseSchema['eval_cache'] {
  return {
    epd,
    cp: evaluation.cp ?? null,
    mate: evaluation.mate ?? null,
    depth: evaluation.depth,
    best_uci: evaluation.bestUci ?? null,
    source: evaluation.source,
    computed_at: now.toISOString(),
  };
}
