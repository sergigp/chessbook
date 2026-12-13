import { describe, expect, it } from 'vitest';
import { GameId } from '../../domain/games/game-id';
import { testDatabase } from '../shared/test-database';
import { aGame } from '../testing/game-builder';
import { createSqliteGameChatRepository } from './sqlite-game-chat-repository';
import { createSqliteGameRepository } from './sqlite-game-repository';

const GAME = GameId.parse('lichess:game0001');
const NOW = '2026-12-01T12:00:00.000Z';

describe('sqlite game chat repository', () => {
  it('should keep the chat session and messages in order', async () => {
    const db = await testDatabase();
    await createSqliteGameRepository(db).insert([aGame()]);
    const chat = createSqliteGameChatRepository(db);

    await chat.saveSession({ gameId: GAME, sessionId: 'session-1' });
    await chat.saveSession({ gameId: GAME, sessionId: 'session-2' });
    await chat.addMessage({ gameId: GAME, role: 'user', ply: 20, text: 'Why?', createdAt: NOW });
    await chat.addMessage({ gameId: GAME, role: 'coach', ply: 20, text: 'Because.', createdAt: NOW });

    expect(await chat.session(GAME)).toBe('session-2');
    expect(await chat.messages(GAME)).toEqual([
      { gameId: GAME, role: 'user', ply: 20, text: 'Why?', createdAt: NOW },
      { gameId: GAME, role: 'coach', ply: 20, text: 'Because.', createdAt: NOW },
    ]);
  });
});
