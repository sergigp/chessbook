import { describe, expect, it } from 'vitest';
import { GameId } from '../../domain/games/game-id';
import { testDatabase } from '../shared/test-database';
import { anAnalysisResult } from '../testing/game-analysis-builder';
import { aGame } from '../testing/game-builder';
import { createSqliteGameAnalysisRepository } from './sqlite-game-analysis-repository';
import { createSqliteGameRepository } from './sqlite-game-repository';

const GAME = GameId.parse('lichess:game0001');
const NOW = '2026-12-01T12:00:00.000Z';

describe('sqlite game analysis repository', () => {
  it('should store a finished analysis and read it back', async () => {
    const db = await testDatabase();
    await createSqliteGameRepository(db).insert([aGame()]);
    const analyses = createSqliteGameAnalysisRepository(db);
    const result = anAnalysisResult({ accuracy: { white: 91, black: 86.9 } });

    await analyses.save({ gameId: GAME, version: 1, status: 'done', updatedAt: NOW, result });

    expect(await analyses.find(GAME)).toEqual({
      gameId: GAME,
      version: 1,
      status: 'done',
      requestedAt: undefined,
      updatedAt: NOW,
      error: undefined,
      result,
    });
  });

  it('should replace the stored analysis', async () => {
    const db = await testDatabase();
    await createSqliteGameRepository(db).insert([aGame()]);
    const analyses = createSqliteGameAnalysisRepository(db);
    await analyses.save({ gameId: GAME, version: 1, status: 'queued', requestedAt: NOW, updatedAt: NOW });

    await analyses.save({ gameId: GAME, version: 1, status: 'failed', updatedAt: NOW, error: 'engine exited' });

    expect(await analyses.find(GAME)).toEqual({
      gameId: GAME,
      version: 1,
      status: 'failed',
      requestedAt: undefined,
      updatedAt: NOW,
      error: 'engine exited',
      result: undefined,
    });
  });

  it('should list summaries with accuracies and counts but no plies', async () => {
    const db = await testDatabase();
    await createSqliteGameRepository(db).insert([aGame()]);
    const analyses = createSqliteGameAnalysisRepository(db);
    const counts = {
      white: { blunders: 1, mistakes: 2, inaccuracies: 3 },
      black: { blunders: 0, mistakes: 1, inaccuracies: 0 },
    };
    await analyses.save({
      gameId: GAME,
      version: 1,
      status: 'done',
      updatedAt: NOW,
      result: anAnalysisResult({ accuracy: { white: 91, black: 86.9 }, counts }),
    });

    expect(await analyses.summaries()).toEqual([
      {
        gameId: GAME,
        version: 1,
        status: 'done',
        requestedAt: undefined,
        updatedAt: NOW,
        accuracy: { white: 91, black: 86.9 },
        counts,
      },
    ]);
  });

  it('should delete the analysis with its game', async () => {
    const db = await testDatabase();
    await createSqliteGameRepository(db).insert([aGame()]);
    const analyses = createSqliteGameAnalysisRepository(db);
    await analyses.save({ gameId: GAME, version: 1, status: 'queued', updatedAt: NOW });

    await db.deleteFrom('game').where('id', '=', GAME).execute();

    expect(await analyses.find(GAME)).toBeUndefined();
  });
});
