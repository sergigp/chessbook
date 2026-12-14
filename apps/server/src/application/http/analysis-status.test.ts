import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { GameAnalysisResponse } from '@chessbook/domain/games/game-analysis-response';
import { GameListItem } from '@chessbook/domain/games/game-list-item';
import { DEFAULT_SETTINGS } from '@chessbook/domain/settings/settings';
import { Username } from '@chessbook/domain/settings/username';
import { ANALYSIS_VERSION } from '../../domain/analysis/analysis-version';
import type { Game } from '../../domain/games/game';
import { GameId } from '../../domain/games/game-id';
import { createSqliteGameAnalysisRepository } from '../../infrastructure/repositories/sqlite-game-analysis-repository';
import { createSqliteGameRepository } from '../../infrastructure/repositories/sqlite-game-repository';
import { createSqliteSettingsRepository } from '../../infrastructure/repositories/sqlite-settings-repository';
import type { Database } from '../../infrastructure/shared/database';
import { fakeAnalysisEngine, type FakeAnalysisEngine } from '../../infrastructure/testing/fake-analysis-engine';
import { deferred } from '../../infrastructure/testing/deferred';
import { fakeCoachModel, type FakeCoachModel } from '../../infrastructure/testing/fake-coach-model';
import { anAnalysisResult } from '../../infrastructure/testing/game-analysis-builder';
import { aGame } from '../../infrastructure/testing/game-builder';
import { createTestApp, TEST_APP_NOW } from '../../infrastructure/testing/test-app';

const MY_SETTINGS = { ...DEFAULT_SETTINGS, lichessUsername: Username.parse('me') };
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -';

describe('analysis status', () => {
  it('should report the game being analysed apart from the queue', async () => {
    const { engine, started, release } = heldEngine();
    const { app, db, worker } = await createTestApp({ engine });
    await seedMyGames(db, [myGame('a', 1), myGame('b', 2)]);

    const running = worker.runUntilIdle();
    await started;
    const response = await app.request('/api/analysis/status');
    release();
    await running;

    expect(await responseOf(response)).toEqual({
      status: 200,
      body: { engine: 'wasm', queued: 1, current: 'lichess:a', coach: 'available' },
    });
  });

  it('should report no game being analysed while the coach writes', async () => {
    const { coach, started, release } = heldCoach();
    const { app, db, worker } = await createTestApp({ coach });
    await seedMyGames(db, [myGame('a', 1)]);

    const running = worker.runUntilIdle();
    await started;
    const response = await app.request('/api/analysis/status');
    release();
    await running;

    expect(await responseOf(response)).toEqual({
      status: 200,
      body: { engine: 'wasm', queued: 0, coach: 'available' },
    });
  });

  it('should queue a game played exactly 60 days ago', async () => {
    const { app, db } = await createTestApp();
    await seedMyGames(db, [myGame('edge', 60)]);

    const status = await app.request('/api/analysis/status');
    const analysis = await app.request('/api/games/lichess:edge/analysis');

    expect(await responseOf(status)).toEqual({ status: 200, body: { engine: 'wasm', queued: 1, coach: 'available' } });
    expect(await responseOf(analysis)).toEqual({ status: 200, body: { status: 'queued' } });
  });

  it('should not queue the games of a username no longer configured', async () => {
    const { app, db } = await createTestApp();
    await seedMyGames(db, [myGame('a', 1)]);
    await createSqliteSettingsRepository(db).save({ ...MY_SETTINGS, lichessUsername: Username.parse('someone-else') });

    const response = await app.request('/api/analysis/status');

    expect(await responseOf(response)).toEqual({
      status: 200,
      body: { engine: 'wasm', queued: 0, coach: 'available' },
    });
  });
});

describe('game analysis across versions', () => {
  it('should keep queued an old game requested under a previous analysis version', async () => {
    const { app, db } = await createTestApp();
    await seedMyGames(db, [myGame('old', 90)]);
    await createSqliteGameAnalysisRepository(db).save({
      gameId: GameId.parse('lichess:old'),
      version: ANALYSIS_VERSION - 1,
      status: 'queued',
      requestedAt: daysAgo(1),
      updatedAt: daysAgo(1),
    });

    const response = await app.request('/api/games/lichess:old/analysis');

    expect(await responseOf(response)).toEqual({ status: 200, body: { status: 'queued' } });
  });

  it('should not serve the result of a previous analysis version', async () => {
    const { app, db } = await createTestApp();
    await seedMyGames(db, [myGame('old', 90)]);
    await createSqliteGameAnalysisRepository(db).save({
      gameId: GameId.parse('lichess:old'),
      version: ANALYSIS_VERSION - 1,
      status: 'done',
      updatedAt: daysAgo(1),
      result: anAnalysisResult(),
    });

    const response = await app.request('/api/games/lichess:old/analysis');

    expect(await responseOf(response)).toEqual({ status: 200, body: { status: 'none' } });
  });
});

describe('analysis requests', () => {
  it('should not redo a finished analysis unless forced', async () => {
    const { app, db, worker } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);
    await worker.runUntilIdle();

    const asked = await app.request('/api/games/lichess:recent/analysis', { method: 'POST' });
    const afterAsking = await app.request('/api/games/lichess:recent/analysis');
    await app.request('/api/games/lichess:recent/analysis?force=true', { method: 'POST' });
    const afterForcing = await app.request('/api/games/lichess:recent/analysis');

    expect(await responseOf(asked)).toEqual({ status: 202, body: { status: 'queued' } });
    expect(GameAnalysisResponse.parse(await afterAsking.json()).status).toBe('done');
    expect(await responseOf(afterForcing)).toEqual({ status: 200, body: { status: 'queued' } });
  });

  it('should queue a failed analysis again on request', async () => {
    const { app, db, worker, engine } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);
    engine.failOn(START);
    await worker.runUntilIdle();

    await app.request('/api/games/lichess:recent/analysis', { method: 'POST' });
    const response = await app.request('/api/games/lichess:recent/analysis');

    expect(await responseOf(response)).toEqual({ status: 200, body: { status: 'queued' } });
  });
});

describe('analysis in the game list', () => {
  it('should list the status of a game waiting for its analysis', async () => {
    const { app, db } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);

    const response = await app.request('/api/games');

    expect(await responseOf(response)).toEqual({
      status: 200,
      body: [listItem('recent', 10, { analysis: { status: 'queued' } })],
    });
  });

  it("should list my accuracy and errors, and my opponent's accuracy, whichever side I played", async () => {
    const { app, db } = await createTestApp();
    await seedMyGames(db, [myGame('white', 10), myGame('black', 11, { white: 'rival', black: 'me', mySide: 'black' })]);
    const analyses = createSqliteGameAnalysisRepository(db);
    const result = anAnalysisResult({
      accuracy: { white: 91, black: 86.9 },
      counts: {
        white: { blunders: 1, mistakes: 2, inaccuracies: 3 },
        black: { blunders: 0, mistakes: 1, inaccuracies: 4 },
      },
    });
    for (const id of ['lichess:white', 'lichess:black']) {
      await analyses.save({
        gameId: GameId.parse(id),
        version: ANALYSIS_VERSION,
        status: 'done',
        updatedAt: TEST_APP_NOW,
        result,
      });
    }

    const response = await app.request('/api/games');

    expect(await responseOf(response)).toEqual({
      status: 200,
      body: [
        listItem('white', 10, {
          analysis: { status: 'done', accuracy: 91, opponentAccuracy: 86.9, blunders: 1, mistakes: 2, inaccuracies: 3 },
        }),
        listItem('black', 11, {
          mySide: 'black',
          opponentRating: 1500,
          myRating: 1480,
          result: 'loss',
          analysis: { status: 'done', accuracy: 86.9, opponentAccuracy: 91, blunders: 0, mistakes: 1, inaccuracies: 4 },
        }),
      ],
    });
  });
});

/** A blitz game I won with White against `rival`, played `days` before `TEST_APP_NOW`. */
function myGame(id: string, days: number, overrides: Partial<z.input<typeof Game>> = {}): Game {
  return aGame({
    id: `lichess:${id}`,
    url: `https://lichess.org/${id}`,
    playedAt: daysAgo(days),
    white: 'me',
    black: 'rival',
    mySide: 'white',
    whiteRating: 1500,
    blackRating: 1480,
    result: '1-0',
    timeClass: 'blitz',
    pgn: '1. e4 e5 2. Nf3 1-0',
    ...overrides,
  });
}

/** Stores `games` as mine, with `me` as my Lichess username. */
async function seedMyGames(db: Database, games: readonly Game[]) {
  await createSqliteSettingsRepository(db).save(MY_SETTINGS);
  await createSqliteGameRepository(db).insert(games);
}

/** How `myGame(id, days)` is listed. */
function listItem(id: string, days: number, overrides: Partial<z.input<typeof GameListItem>> = {}) {
  return GameListItem.parse({
    gameId: `lichess:${id}`,
    source: 'lichess',
    url: `https://lichess.org/${id}`,
    playedAt: daysAgo(days),
    mySide: 'white',
    opponent: 'rival',
    myRating: 1500,
    opponentRating: 1480,
    result: 'win',
    moves: ['e2e4', 'e7e5', 'g1f3'],
    sanMoves: ['e4', 'e5', 'Nf3'],
    ...overrides,
  });
}

/** An engine that answers nothing until released; `started` resolves on its first search. */
function heldEngine(): { engine: FakeAnalysisEngine; started: Promise<void>; release: () => void } {
  const fake = fakeAnalysisEngine();
  const start = deferred();
  const held = deferred();
  return {
    engine: {
      ...fake,
      analyse: async (fen, options) => {
        start.resolve();
        await held.promise;
        return fake.analyse(fen, options);
      },
    },
    started: start.promise,
    release: () => held.resolve(),
  };
}

/** A coach that writes nothing until released; `started` resolves when it is first asked to write. */
function heldCoach(): { coach: FakeCoachModel; started: Promise<void>; release: () => void } {
  const fake = fakeCoachModel();
  const start = deferred();
  const held = deferred();
  return {
    coach: {
      ...fake,
      complete: async (prompt, options) => {
        start.resolve();
        await held.promise;
        return fake.complete(prompt, options);
      },
    },
    started: start.promise,
    release: () => held.resolve(),
  };
}

function daysAgo(days: number): string {
  return new Date(new Date(TEST_APP_NOW).getTime() - days * 86_400_000).toISOString();
}

async function responseOf(response: Response): Promise<{ status: number; body: unknown }> {
  return { status: response.status, body: await response.json() };
}
