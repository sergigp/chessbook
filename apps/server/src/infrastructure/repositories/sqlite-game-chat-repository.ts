import { ChatMessage } from '@chessbook/domain/games/chat-message';
import type { ChatSession } from '../../domain/coach/chat-session';
import type { StoredChatMessage } from '../../domain/coach/stored-chat-message';
import { GameId } from '../../domain/games/game-id';
import type { Database } from '../shared/database';
import type { DatabaseSchema } from '../shared/database-schema';

/** The conversation with the coach about each game: the CLI session it continues and the messages. */
export interface GameChatRepository {
  session(gameId: GameId): Promise<string | undefined>;
  /** Inserts or replaces the game's conversation. */
  saveSession(session: ChatSession): Promise<void>;
  messages(gameId: GameId): Promise<StoredChatMessage[]>;
  addMessage(message: StoredChatMessage): Promise<void>;
}

export function createSqliteGameChatRepository(db: Database): GameChatRepository {
  return {
    session: async (gameId) =>
      (await db.selectFrom('game_chat').select('session_id').where('game_id', '=', gameId).executeTakeFirst())
        ?.session_id,
    saveSession: async ({ gameId, sessionId }) => {
      await db
        .insertInto('game_chat')
        .values({ game_id: gameId, session_id: sessionId })
        .onConflict((conflict) => conflict.column('game_id').doUpdateSet({ session_id: sessionId }))
        .execute();
    },
    messages: async (gameId) =>
      (await db.selectFrom('game_chat_message').selectAll().where('game_id', '=', gameId).orderBy('id').execute()).map(
        toMessage,
      ),
    addMessage: async (message) => {
      await db
        .insertInto('game_chat_message')
        .values({
          game_id: message.gameId,
          ply: message.ply,
          role: message.role,
          text: message.text,
          created_at: message.createdAt,
        })
        .execute();
    },
  };
}

function toMessage(
  row: Pick<DatabaseSchema['game_chat_message'], 'game_id' | 'ply' | 'role' | 'text' | 'created_at'>,
): StoredChatMessage {
  return {
    gameId: GameId.parse(row.game_id),
    ...ChatMessage.parse({ role: row.role, ply: row.ply, text: row.text, createdAt: row.created_at }),
  };
}
