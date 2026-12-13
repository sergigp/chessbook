import type { JobSource, Job } from '../../domain/shared/background-job';

export interface BackgroundWorkerDeps {
  /** highest priority first */
  readonly sources: readonly JobSource[];
  readonly log: (message: string) => void;
  /** when false (tests) `kick` does nothing and work only runs in `runUntilIdle` */
  readonly autoRun: boolean;
}

export interface BackgroundWorker {
  /** Starts working through the sources unless already working. */
  kick(): void;
  /** Works until no source has a job; joins a run in progress. */
  runUntilIdle(): Promise<void>;
  /** Stops after the running job. */
  stop(): Promise<void>;
  /** The running job. */
  current(): Job | undefined;
}

/** Runs one job at a time from the first source that has one. */
export function createBackgroundWorker(deps: BackgroundWorkerDeps): BackgroundWorker {
  const state: { running?: Promise<void>; current?: Job; stopped: boolean; again: boolean } = {
    stopped: false,
    again: false,
  };

  const nextJob = async (): Promise<Job | undefined> => {
    for (const source of deps.sources) {
      const job = await source.next();
      if (job) return job;
    }
    return undefined;
  };

  const loop = async () => {
    try {
      await work();
    } catch (error) {
      // a source that cannot even find work: stop until the next kick
      deps.log(`background work failed: ${error instanceof Error ? error.message : String(error)}`);
      state.current = undefined;
    }
  };

  const work = async () => {
    do {
      state.again = false;
      for (let job = await nextJob(); job && !state.stopped; job = await nextJob()) {
        state.current = job;
        try {
          await job.run();
        } catch (error) {
          // a job that throws would be picked again at once: stop until the next kick
          deps.log(`background job ${job.label} failed: ${error instanceof Error ? error.message : String(error)}`);
          state.current = undefined;
          return;
        }
        state.current = undefined;
      }
    } while (state.again && !state.stopped);
  };

  const run = (): Promise<void> => {
    if (state.running) {
      state.again = true;
      return state.running;
    }
    state.running = loop().finally(() => {
      state.running = undefined;
      // kicked after the loop's last look for work
      if (state.again && !state.stopped && deps.autoRun) void run();
    });
    return state.running;
  };

  return {
    kick: () => {
      if (deps.autoRun && !state.stopped) void run();
    },
    runUntilIdle: () => run(),
    stop: async () => {
      state.stopped = true;
      await state.running;
    },
    current: () => state.current,
  };
}
