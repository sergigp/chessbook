import { describe, expect, it } from 'vitest';
import { GameId } from '../../domain/games/game-id';
import { testDatabase } from '../shared/test-database';
import { aGame } from '../testing/game-builder';
import { createSqliteCoachTextRepository } from './sqlite-coach-text-repository';
import { createSqliteGameRepository } from './sqlite-game-repository';

const GAME = GameId.parse('lichess:game0001');
const NOW = '2026-12-01T12:00:00.000Z';

describe('sqlite coach text repository', () => {
  it('should store the summary and explanations and replace one', async () => {
    const db = await testDatabase();
    await createSqliteGameRepository(db).insert([aGame()]);
    const coach = createSqliteCoachTextRepository(db);
    await coach.saveText({ gameId: GAME, status: 'writing', promptVersion: 1, updatedAt: NOW });
    await coach.saveText({
      gameId: GAME,
      ply: 7,
      status: 'pending',
      promptVersion: 1,
      requestedAt: NOW,
      updatedAt: NOW,
    });

    await coach.saveText({
      gameId: GAME,
      status: 'done',
      text: 'Well played.',
      model: 'sonnet',
      promptVersion: 1,
      updatedAt: NOW,
    });

    expect(await coach.texts(GAME)).toEqual([
      {
        gameId: GAME,
        ply: undefined,
        status: 'done',
        text: 'Well played.',
        model: 'sonnet',
        promptVersion: 1,
        requestedAt: undefined,
        error: undefined,
        updatedAt: NOW,
      },
      {
        gameId: GAME,
        ply: 7,
        status: 'pending',
        text: undefined,
        model: undefined,
        promptVersion: 1,
        requestedAt: NOW,
        error: undefined,
        updatedAt: NOW,
      },
    ]);
    expect(await coach.summaries()).toEqual([
      { gameId: GAME, ply: undefined, status: 'done', promptVersion: 1, requestedAt: undefined, updatedAt: NOW },
      { gameId: GAME, ply: 7, status: 'pending', promptVersion: 1, requestedAt: NOW, updatedAt: NOW },
    ]);
  });
});
