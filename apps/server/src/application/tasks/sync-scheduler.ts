import type { GameSynchronizer } from '../../domain/services/game-synchronizer';
import type { SettingsManager } from '../../domain/services/settings-manager';
import type { Clock } from '../../infrastructure/shared/clock';

/** How often the scheduler looks at the settings and the time. */
export const SYNC_TICK_MS = 60_000;

export interface SyncSchedulerDeps {
  readonly synchronizer: GameSynchronizer;
  readonly settings: Pick<SettingsManager, 'get'>;
  readonly clock: Clock;
  readonly log: (message: string) => void;
  /** wakes the background worker, so failed work is retried and paused coach work resumes */
  readonly kick: () => void;
}

export interface SyncScheduler {
  /** Checks every minute from now on. */
  start(): void;
  stop(): void;
  /** One check: syncs when an interval has passed since start-up, the last sync or the last change of the interval. */
  tick(): Promise<void>;
}

/** Syncs my games every `autoSyncMinutes` (0: never) while the server runs. */
export function createSyncScheduler(deps: SyncSchedulerDeps): SyncScheduler {
  const state: { armedAt: number; minutes?: number; timer?: ReturnType<typeof setInterval>; running: boolean } = {
    armedAt: deps.clock.now().getTime(),
    running: false,
  };

  const tick = async () => {
    deps.kick();
    if (state.running) return;
    const settings = await deps.settings.get();
    const now = deps.clock.now().getTime();
    if (settings.autoSyncMinutes !== state.minutes) {
      // first look, or the interval changed: the next sync is one interval from now
      if (state.minutes !== undefined) state.armedAt = now;
      state.minutes = settings.autoSyncMinutes;
    }
    if (state.minutes === 0 || (!settings.lichessUsername && !settings.chesscomUsername)) return;
    if (now - state.armedAt < state.minutes * 60_000) return;
    state.armedAt = now;
    state.running = true;
    try {
      const report = await deps.synchronizer.sync();
      if (report.isOk() && report.value.added > 0) deps.log(`scheduled sync: ${report.value.added} new games`);
    } catch (error) {
      deps.log(`scheduled sync failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      state.running = false;
    }
  };

  return {
    start: () => {
      state.armedAt = deps.clock.now().getTime();
      state.timer ??= setInterval(() => void tick(), SYNC_TICK_MS);
    },
    stop: () => {
      if (state.timer) clearInterval(state.timer);
      state.timer = undefined;
    },
    tick,
  };
}
