import type { Epd } from '@chessbook/domain/chess/epd';
import { TrainCard } from '../../domain/train/train-card';
import type { Database } from '../shared/database';
import type { DatabaseSchema } from '../shared/database-schema';

/** Spaced-repetition cards of training positions (`train_card`). */
export interface TrainCardRepository {
  list(): Promise<TrainCard[]>;
  find(epd: Epd): Promise<TrainCard | undefined>;
  /** Upsert by position. */
  save(card: TrainCard): Promise<void>;
}

export function createSqliteTrainCardRepository(db: Database): TrainCardRepository {
  return {
    list: async () => (await db.selectFrom('train_card').selectAll().orderBy('epd').execute()).map(toCard),
    find: async (epd) => {
      const row = await db.selectFrom('train_card').selectAll().where('epd', '=', epd).executeTakeFirst();
      return row && toCard(row);
    },
    save: async (card) => {
      const row = toRow(card);
      await db
        .insertInto('train_card')
        .values(row)
        .onConflict((c) => c.column('epd').doUpdateSet(row))
        .execute();
    },
  };
}

function toCard(row: DatabaseSchema['train_card']): TrainCard {
  return TrainCard.parse({
    epd: row.epd,
    state: row.state,
    stability: row.stability,
    difficulty: row.difficulty,
    dueAt: row.due_at,
    lastReviewAt: row.last_review_at ?? undefined,
    reps: row.reps,
    lapses: row.lapses,
    learningSteps: row.learning_steps,
    scheduledDays: row.scheduled_days,
  });
}

function toRow(card: TrainCard): DatabaseSchema['train_card'] {
  return {
    epd: card.epd,
    state: card.state,
    stability: card.stability,
    difficulty: card.difficulty,
    due_at: card.dueAt,
    last_review_at: card.lastReviewAt ?? null,
    reps: card.reps,
    lapses: card.lapses,
    learning_steps: card.learningSteps,
    scheduled_days: card.scheduledDays,
  };
}
