import { Result } from 'better-result';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '@chessbook/domain/settings/settings';
import { Username } from '@chessbook/domain/settings/username';
import { createGameSynchronizer, type GameSynchronizer } from '../../domain/services/game-synchronizer';
import { createSettingsManager } from '../../domain/services/settings-manager';
import type { GameReviewer } from '../../domain/services/game-reviewer';
import { createSqliteGameRepository } from '../../infrastructure/repositories/sqlite-game-repository';
import { createSqliteSettingsRepository } from '../../infrastructure/repositories/sqlite-settings-repository';
import { fixedClock } from '../../infrastructure/shared/clock';
import type { Database } from '../../infrastructure/shared/database';
import { testDatabase } from '../../infrastructure/shared/test-database';
import { createSqliteTransactor } from '../../infrastructure/shared/transactor';
import { deferred } from '../../infrastructure/testing/deferred';
import { fakeGameSource } from '../../infrastructure/testing/fake-game-source';
import { createSyncScheduler, SYNC_TICK_MS, type SyncScheduler } from './sync-scheduler';

const MINUTE = 60_000;
const START_UP = '2026-12-01T12:00:00.000Z';
const MY_SETTINGS = { ...DEFAULT_SETTINGS, lichessUsername: Username.parse('me') };
const SERVED_GAME = {
  id: 'lichess:g1',
  source: 'lichess' as const,
  url: 'https://lichess.org/g1',
  playedAt: '2026-11-30T10:00:00.000Z',
  white: 'me',
  black: 'rival',
  result: '1-0' as const,
  timeClass: 'blitz',
  pgn: '1. e4 e5 1-0',
};
const NO_REVIEW: GameReviewer = { reviewAll: async () => ({ mistakes: 0, gaps: 0 }), list: async () => [] };

afterEach(() => {
  vi.useRealTimers();
});

describe('sync scheduler', () => {
  it('should sync every hour from one hour after start-up and queue the new games', async () => {
    const db = await testDatabase();
    const settings = createSqliteSettingsRepository(db);
    await settings.save(MY_SETTINGS);
    const source = fakeGameSource('lichess', [SERVED_GAME]);
    const stored: string[] = [];
    const synchronizer = createGameSynchronizer({
      sources: [source],
      games: createSqliteGameRepository(db),
      settings,
      reviewer: NO_REVIEW,
      onGamesStored: () => stored.push('analyse'),
    });
    const clock = fixedClock(START_UP);
    const scheduler = schedulerOver(db, { synchronizer, clock, log: () => undefined, kick: () => undefined });

    await tickMinutes(scheduler, clock, 59);
    const beforeAnHour = [...source.requests];
    await tickMinutes(scheduler, clock, 61);

    expect(beforeAnHour).toEqual([]);
    expect(source.requests).toEqual(['me', 'me']);
    expect(stored).toEqual(['analyse']);
  });

  it('should not sync when turned off', async () => {
    const db = await testDatabase();
    const settings = createSqliteSettingsRepository(db);
    await settings.save({ ...MY_SETTINGS, autoSyncMinutes: 0 });
    const source = fakeGameSource('lichess', [SERVED_GAME]);
    const synchronizer = createGameSynchronizer({
      sources: [source],
      games: createSqliteGameRepository(db),
      settings,
      reviewer: NO_REVIEW,
    });
    const clock = fixedClock(START_UP);
    const scheduler = schedulerOver(db, { synchronizer, clock, log: () => undefined, kick: () => undefined });

    await tickMinutes(scheduler, clock, 400);

    expect(source.requests).toEqual([]);
  });

  it('should not sync without a username', async () => {
    const db = await testDatabase();
    const settings = createSqliteSettingsRepository(db);
    await settings.save(DEFAULT_SETTINGS);
    const source = fakeGameSource('lichess', [SERVED_GAME]);
    const synchronizer = createGameSynchronizer({
      sources: [source],
      games: createSqliteGameRepository(db),
      settings,
      reviewer: NO_REVIEW,
    });
    const clock = fixedClock(START_UP);
    const scheduler = schedulerOver(db, { synchronizer, clock, log: () => undefined, kick: () => undefined });

    await tickMinutes(scheduler, clock, 120);

    expect(source.requests).toEqual([]);
  });

  it('should schedule the next sync one new interval after the setting changes', async () => {
    const db = await testDatabase();
    const settings = createSqliteSettingsRepository(db);
    await settings.save(MY_SETTINGS);
    const source = fakeGameSource('lichess', [SERVED_GAME]);
    const synchronizer = createGameSynchronizer({
      sources: [source],
      games: createSqliteGameRepository(db),
      settings,
      reviewer: NO_REVIEW,
    });
    const clock = fixedClock(START_UP);
    const scheduler = schedulerOver(db, { synchronizer, clock, log: () => undefined, kick: () => undefined });
    await tickMinutes(scheduler, clock, 50);

    await settings.save({ ...MY_SETTINGS, autoSyncMinutes: 15 });
    // the change is seen at the next minute's check, which arms the new interval
    await tickMinutes(scheduler, clock, 15);
    const before = [...source.requests];
    await tickMinutes(scheduler, clock, 1);

    expect(before).toEqual([]);
    expect(source.requests).toEqual(['me']);
  });

  it('should wake the background worker every minute so failed work is retried', async () => {
    const db = await testDatabase();
    await createSqliteSettingsRepository(db).save({ ...MY_SETTINGS, autoSyncMinutes: 0 });
    const { synchronizer } = scriptedSynchronizer([]);
    const clock = fixedClock(START_UP);
    let wakeUps = 0;
    const scheduler = schedulerOver(db, {
      synchronizer,
      clock,
      log: () => undefined,
      kick: () => {
        wakeUps += 1;
      },
    });

    await tickMinutes(scheduler, clock, 3);

    expect(wakeUps).toBe(3);
  });

  it('should not start a sync while the previous one runs', async () => {
    const db = await testDatabase();
    await createSqliteSettingsRepository(db).save(MY_SETTINGS);
    const held = deferred();
    const { synchronizer, calls, started } = scriptedSynchronizer([1, 1], held.promise);
    const clock = fixedClock(START_UP);
    const scheduler = schedulerOver(db, { synchronizer, clock, log: () => undefined, kick: () => undefined });

    clock.advance(60 * MINUTE);
    const first = scheduler.tick();
    await started;
    clock.advance(60 * MINUTE);
    await scheduler.tick();
    held.resolve();
    await first;

    expect(calls).toEqual([1]);
  });

  it('should sync with only a Chess.com username', async () => {
    const db = await testDatabase();
    await createSqliteSettingsRepository(db).save({ ...DEFAULT_SETTINGS, chesscomUsername: Username.parse('me') });
    const { synchronizer, calls } = scriptedSynchronizer([1]);
    const clock = fixedClock(START_UP);
    const scheduler = schedulerOver(db, { synchronizer, clock, log: () => undefined, kick: () => undefined });

    clock.advance(60 * MINUTE);
    await scheduler.tick();

    expect(calls).toEqual([1]);
  });

  it('should not ask the synchronizer without any username', async () => {
    const db = await testDatabase();
    await createSqliteSettingsRepository(db).save(DEFAULT_SETTINGS);
    const { synchronizer, calls } = scriptedSynchronizer([1]);
    const clock = fixedClock(START_UP);
    const scheduler = schedulerOver(db, { synchronizer, clock, log: () => undefined, kick: () => undefined });

    clock.advance(60 * MINUTE);
    await scheduler.tick();

    expect(calls).toEqual([]);
  });

  it('should log only the syncs that added games', async () => {
    const db = await testDatabase();
    await createSqliteSettingsRepository(db).save(MY_SETTINGS);
    const { synchronizer } = scriptedSynchronizer([2, 0]);
    const clock = fixedClock(START_UP);
    const logs: string[] = [];
    const scheduler = schedulerOver(db, {
      synchronizer,
      clock,
      log: (message) => logs.push(message),
      kick: () => undefined,
    });

    clock.advance(60 * MINUTE);
    await scheduler.tick();
    clock.advance(60 * MINUTE);
    await scheduler.tick();

    expect(logs).toEqual(['scheduled sync: 2 new games']);
  });

  it('should log a failed sync and sync again at the next interval', async () => {
    const db = await testDatabase();
    await createSqliteSettingsRepository(db).save(MY_SETTINGS);
    const { synchronizer, calls } = scriptedSynchronizer([new Error('network down'), 1]);
    const clock = fixedClock(START_UP);
    const logs: string[] = [];
    const scheduler = schedulerOver(db, {
      synchronizer,
      clock,
      log: (message) => logs.push(message),
      kick: () => undefined,
    });

    clock.advance(60 * MINUTE);
    await scheduler.tick();
    clock.advance(60 * MINUTE);
    await scheduler.tick();

    expect(calls).toEqual([1, 2]);
    expect(logs).toEqual(['scheduled sync failed: network down', 'scheduled sync: 1 new games']);
  });

  it('should check every minute once started and no more once stopped', async () => {
    vi.useFakeTimers();
    const db = await testDatabase();
    await createSqliteSettingsRepository(db).save(MY_SETTINGS);
    const { synchronizer, calls } = scriptedSynchronizer([1, 1]);
    const clock = fixedClock(START_UP);
    const scheduler = schedulerOver(db, { synchronizer, clock, log: () => undefined, kick: () => undefined });
    clock.advance(30 * MINUTE);

    scheduler.start();
    clock.advance(60 * MINUTE);
    await vi.advanceTimersByTimeAsync(SYNC_TICK_MS);
    scheduler.stop();
    clock.advance(60 * MINUTE);
    await vi.advanceTimersByTimeAsync(SYNC_TICK_MS);

    expect(calls).toEqual([1]);
  });
});

/** The scheduler over the asserted ports; it reads the settings of `db` through the real settings manager. */
function schedulerOver(
  db: Database,
  ports: {
    readonly synchronizer: GameSynchronizer;
    readonly clock: ReturnType<typeof fixedClock>;
    readonly log: (message: string) => void;
    readonly kick: () => void;
  },
): SyncScheduler {
  const settings = createSettingsManager({
    settings: createSqliteSettingsRepository(db),
    transactor: createSqliteTransactor(db),
  });
  return createSyncScheduler({ ...ports, settings });
}

/** Advances the clock minute by minute, ticking each minute. */
async function tickMinutes(scheduler: SyncScheduler, clock: ReturnType<typeof fixedClock>, minutes: number) {
  for (let minute = 0; minute < minutes; minute += 1) {
    clock.advance(MINUTE);
    await scheduler.tick();
  }
}

/**
 * A synchronizer that adds the next of `added` games per sync (or throws for an Error), held while `hold` is pending;
 * `started` resolves when the first sync starts.
 */
function scriptedSynchronizer(added: (number | Error)[], hold: Promise<void> = Promise.resolve()) {
  const calls: number[] = [];
  const start = deferred();
  const synchronizer: GameSynchronizer = {
    sync: async () => {
      calls.push(calls.length + 1);
      start.resolve();
      await hold;
      const next = added.shift() ?? 0;
      if (next instanceof Error) throw next;
      return Result.ok({ fetched: next, added: next, mistakes: 0, gaps: 0, errors: [] });
    },
  };
  return { synchronizer, calls, started: start.promise };
}
