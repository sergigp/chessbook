import { TrainAnswerLog } from '../../domain/train/train-answer-log';
import type { Database } from '../shared/database';

/** Every answer given to a training position (`train_review_log`). */
export interface TrainAnswerLogRepository {
  insert(log: TrainAnswerLog): Promise<void>;
  /** newest first */
  list(): Promise<TrainAnswerLog[]>;
}

export function createSqliteTrainAnswerLogRepository(db: Database): TrainAnswerLogRepository {
  return {
    insert: async ({ epd, grade, answeredAt }) => {
      await db.insertInto('train_review_log').values({ epd, grade, answered_at: answeredAt }).execute();
    },
    list: async () =>
      (await db.selectFrom('train_review_log').selectAll().orderBy('id', 'desc').execute()).map((row) =>
        TrainAnswerLog.parse({ epd: row.epd, grade: row.grade, answeredAt: row.answered_at }),
      ),
  };
}
