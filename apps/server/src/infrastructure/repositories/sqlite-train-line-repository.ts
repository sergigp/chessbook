import { Epd } from '@chessbook/domain/chess/epd';
import { TrainLine } from '@chessbook/domain/train/train-line';
import type { Clock } from '../shared/clock';
import { chunks } from '../shared/chunks';
import type { Database } from '../shared/database';
import type { DatabaseSchema } from '../shared/database-schema';

/** Solutions of engine positions (`train_line`). */
export interface TrainLineRepository {
  findMany(epds: readonly Epd[]): Promise<ReadonlyMap<Epd, TrainLine>>;
  /** Stores the line, replacing the one of its position. */
  save(line: TrainLine): Promise<void>;
}

/** Keeps each query under SQLite's bound-parameter limit. */
const CHUNK_SIZE = 500;

export function createSqliteTrainLineRepository(db: Database, clock: Clock): TrainLineRepository {
  return {
    findMany: async (epds) => {
      const rows = await Promise.all(
        chunks(epds, CHUNK_SIZE).map((chunk) =>
          db.selectFrom('train_line').selectAll().where('epd', 'in', chunk).execute(),
        ),
      );
      return new Map(rows.flat().map((row) => [Epd.parse(row.epd), toLine(row)]));
    },
    save: async (line) => {
      const row = toRow(line, clock.now());
      await db
        .insertInto('train_line')
        .values(row)
        .onConflict((c) => c.column('epd').doUpdateSet(row))
        .execute();
    },
  };
}

function toLine(row: DatabaseSchema['train_line']): TrainLine {
  return TrainLine.parse({ epd: row.epd, moves: JSON.parse(row.moves_json), scores: JSON.parse(row.scores_json) });
}

function toRow(line: TrainLine, now: Date): DatabaseSchema['train_line'] {
  return {
    epd: line.epd,
    moves_json: JSON.stringify(line.moves),
    scores_json: JSON.stringify(line.scores),
    computed_at: now.toISOString(),
  };
}
