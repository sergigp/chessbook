import { sql, type Kysely } from 'kysely';
import type { Migration } from 'kysely/migration';

/** Append-only. Never edit a migration that has shipped; add a new one. */
export const migrations: Record<string, Migration> = {
  '0001_initial': {
    async up(db: Kysely<unknown>) {
      await db.schema
        .createTable('settings')
        .addColumn('key', 'text', (c) => c.primaryKey())
        .addColumn('value_json', 'text', (c) => c.notNull())
        .execute();
      await db.schema
        .createTable('repertoire')
        .addColumn('id', 'text', (c) => c.primaryKey())
        .addColumn('name', 'text', (c) => c.notNull())
        .addColumn('side', 'text', (c) => c.notNull())
        .addColumn('coverage_threshold', 'real')
        .addColumn('created_at', 'text', (c) => c.notNull())
        .execute();
      await db.schema
        .createTable('repertoire_move')
        .addColumn('id', 'text', (c) => c.primaryKey())
        .addColumn('repertoire_id', 'text', (c) => c.notNull().references('repertoire.id').onDelete('cascade'))
        .addColumn('epd', 'text', (c) => c.notNull())
        .addColumn('uci', 'text', (c) => c.notNull())
        .addColumn('san', 'text', (c) => c.notNull())
        .addColumn('epd_after', 'text', (c) => c.notNull())
        .addColumn('mine', 'integer', (c) => c.notNull())
        .addColumn('source', 'text', (c) => c.notNull())
        .addColumn('disabled', 'integer', (c) => c.notNull().defaultTo(0))
        .addColumn('created_at', 'text', (c) => c.notNull())
        .addUniqueConstraint('repertoire_move_unique', ['repertoire_id', 'epd', 'uci'])
        .execute();
      await db.schema
        .createIndex('repertoire_move_epd')
        .on('repertoire_move')
        .columns(['repertoire_id', 'epd'])
        .execute();
      await db.schema
        .createTable('note')
        .addColumn('repertoire_id', 'text', (c) => c.notNull().references('repertoire.id').onDelete('cascade'))
        .addColumn('epd', 'text', (c) => c.notNull())
        .addColumn('uci', 'text', (c) => c.notNull())
        .addColumn('text', 'text', (c) => c.notNull())
        .addPrimaryKeyConstraint('note_pk', ['repertoire_id', 'epd', 'uci'])
        .execute();
      await db.schema
        .createTable('srs_card')
        .addColumn('move_id', 'text', (c) => c.primaryKey().references('repertoire_move.id').onDelete('cascade'))
        .addColumn('state', 'integer', (c) => c.notNull())
        .addColumn('stability', 'real', (c) => c.notNull())
        .addColumn('difficulty', 'real', (c) => c.notNull())
        .addColumn('due_at', 'text', (c) => c.notNull())
        .addColumn('last_review_at', 'text')
        .addColumn('reps', 'integer', (c) => c.notNull())
        .addColumn('lapses', 'integer', (c) => c.notNull())
        .addColumn('learning_steps', 'integer', (c) => c.notNull())
        .addColumn('scheduled_days', 'real', (c) => c.notNull())
        .execute();
      await db.schema
        .createTable('review_log')
        .addColumn('id', 'integer', (c) => c.primaryKey().autoIncrement())
        .addColumn('move_id', 'text', (c) => c.notNull().references('repertoire_move.id').onDelete('cascade'))
        .addColumn('reviewed_at', 'text', (c) => c.notNull())
        .addColumn('outcome', 'text', (c) => c.notNull())
        .addColumn('session_id', 'text', (c) => c.notNull())
        .execute();
      await db.schema
        .createTable('practice_session')
        .addColumn('id', 'text', (c) => c.primaryKey())
        .addColumn('state_json', 'text', (c) => c.notNull())
        .addColumn('created_at', 'text', (c) => c.notNull())
        .addColumn('finished_at', 'text')
        .execute();
      await db.schema
        .createTable('explorer_cache')
        .addColumn('source', 'text', (c) => c.notNull())
        .addColumn('epd', 'text', (c) => c.notNull())
        .addColumn('band', 'text', (c) => c.notNull())
        .addColumn('json', 'text', (c) => c.notNull())
        .addColumn('fetched_at', 'text', (c) => c.notNull())
        .addPrimaryKeyConstraint('explorer_cache_pk', ['source', 'epd', 'band'])
        .execute();
      await db.schema
        .createTable('eval_cache')
        .addColumn('epd', 'text', (c) => c.primaryKey())
        .addColumn('cp', 'integer')
        .addColumn('mate', 'integer')
        .addColumn('depth', 'integer', (c) => c.notNull())
        .addColumn('best_uci', 'text')
        .addColumn('source', 'text', (c) => c.notNull())
        .addColumn('computed_at', 'text', (c) => c.notNull())
        .execute();
      await db.schema
        .createTable('coverage_cache')
        .addColumn('repertoire_id', 'text', (c) => c.primaryKey().references('repertoire.id').onDelete('cascade'))
        .addColumn('version', 'text', (c) => c.notNull())
        .addColumn('json', 'text', (c) => c.notNull())
        .addColumn('computed_at', 'text', (c) => c.notNull())
        .execute();
      await db.schema
        .createTable('game')
        .addColumn('id', 'text', (c) => c.primaryKey())
        .addColumn('source', 'text', (c) => c.notNull())
        .addColumn('url', 'text', (c) => c.notNull())
        .addColumn('played_at', 'text', (c) => c.notNull())
        .addColumn('my_side', 'text', (c) => c.notNull())
        .addColumn('white', 'text', (c) => c.notNull())
        .addColumn('black', 'text', (c) => c.notNull())
        .addColumn('white_rating', 'integer')
        .addColumn('black_rating', 'integer')
        .addColumn('result', 'text', (c) => c.notNull())
        .addColumn('time_class', 'text', (c) => c.notNull())
        .addColumn('pgn', 'text', (c) => c.notNull())
        .addColumn('repertoire_id', 'text', (c) => c.references('repertoire.id').onDelete('set null'))
        .addColumn('deviation_ply', 'integer')
        .addColumn('deviation_kind', 'text')
        .addColumn('expected_uci', 'text')
        .execute();
      await db.schema
        .createTable('daily_activity')
        .addColumn('date', 'text', (c) => c.primaryKey())
        .addColumn('moves_practiced', 'integer', (c) => c.notNull())
        .execute();
      await sql`select 1`.execute(db);
    },
  },
  '0002_train': {
    async up(db: Kysely<unknown>) {
      await db.schema
        .createTable('train_line')
        .addColumn('epd', 'text', (c) => c.primaryKey())
        .addColumn('moves_json', 'text', (c) => c.notNull())
        .addColumn('scores_json', 'text', (c) => c.notNull())
        .addColumn('computed_at', 'text', (c) => c.notNull())
        .execute();
      await db.schema
        .createTable('train_card')
        .addColumn('epd', 'text', (c) => c.primaryKey())
        .addColumn('state', 'integer', (c) => c.notNull())
        .addColumn('stability', 'real', (c) => c.notNull())
        .addColumn('difficulty', 'real', (c) => c.notNull())
        .addColumn('due_at', 'text', (c) => c.notNull())
        .addColumn('last_review_at', 'text')
        .addColumn('reps', 'integer', (c) => c.notNull())
        .addColumn('lapses', 'integer', (c) => c.notNull())
        .addColumn('learning_steps', 'integer', (c) => c.notNull())
        .addColumn('scheduled_days', 'real', (c) => c.notNull())
        .execute();
      await db.schema
        .createTable('train_review_log')
        .addColumn('id', 'integer', (c) => c.primaryKey().autoIncrement())
        .addColumn('epd', 'text', (c) => c.notNull())
        .addColumn('grade', 'text', (c) => c.notNull())
        .addColumn('answered_at', 'text', (c) => c.notNull())
        .execute();
    },
  },
  '0003_line_depth': {
    async up(db: Kysely<unknown>) {
      await db.schema.alterTable('repertoire').addColumn('line_depth', 'integer').execute();
      // analyses cached before the line depth existed are recomputed
      await sql`delete from coverage_cache`.execute(db);
    },
  },
  '0004_game_analysis': {
    async up(db: Kysely<unknown>) {
      await db.schema
        .createTable('game_analysis')
        .addColumn('game_id', 'text', (c) => c.primaryKey().references('game.id').onDelete('cascade'))
        .addColumn('version', 'integer', (c) => c.notNull())
        .addColumn('status', 'text', (c) => c.notNull())
        .addColumn('requested_at', 'text')
        .addColumn('updated_at', 'text', (c) => c.notNull())
        .addColumn('error', 'text')
        .addColumn('accuracy_white', 'real')
        .addColumn('accuracy_black', 'real')
        .addColumn('counts_json', 'text')
        .addColumn('result_json', 'text')
        .execute();
    },
  },
  '0005_game_coach': {
    async up(db: Kysely<unknown>) {
      await db.schema
        .createTable('game_coach_text')
        .addColumn('game_id', 'text', (c) => c.notNull().references('game.id').onDelete('cascade'))
        // -1 = the game summary, else the 0-based index of the explained move
        .addColumn('ply', 'integer', (c) => c.notNull())
        .addColumn('status', 'text', (c) => c.notNull())
        .addColumn('text', 'text')
        .addColumn('model', 'text')
        .addColumn('prompt_version', 'integer', (c) => c.notNull())
        .addColumn('requested_at', 'text')
        .addColumn('error', 'text')
        .addColumn('updated_at', 'text', (c) => c.notNull())
        .addPrimaryKeyConstraint('game_coach_text_pk', ['game_id', 'ply'])
        .execute();
      await db.schema
        .createTable('game_chat')
        .addColumn('game_id', 'text', (c) => c.primaryKey().references('game.id').onDelete('cascade'))
        .addColumn('session_id', 'text', (c) => c.notNull())
        .execute();
      await db.schema
        .createTable('game_chat_message')
        .addColumn('id', 'integer', (c) => c.primaryKey().autoIncrement())
        .addColumn('game_id', 'text', (c) => c.notNull().references('game.id').onDelete('cascade'))
        .addColumn('ply', 'integer', (c) => c.notNull())
        .addColumn('role', 'text', (c) => c.notNull())
        .addColumn('text', 'text', (c) => c.notNull())
        .addColumn('created_at', 'text', (c) => c.notNull())
        .execute();
      await db.schema.createIndex('game_chat_message_game').on('game_chat_message').column('game_id').execute();
    },
  },
};
