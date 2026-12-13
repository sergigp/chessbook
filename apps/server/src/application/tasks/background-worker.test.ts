import { describe, expect, it } from 'vitest';
import type { Job, JobSource } from '../../domain/shared/background-job';
import { deferred } from '../../infrastructure/testing/deferred';
import { createBackgroundWorker } from './background-worker';

describe('background worker', () => {
  it('should run every job of the first source before the next source', async () => {
    const done: string[] = [];
    const worker = createBackgroundWorker({
      sources: [queueSource(['a1', 'a2'], done), queueSource(['b1'], done)],
      log: () => undefined,
      autoRun: false,
    });

    await worker.runUntilIdle();

    expect(done).toEqual(['a1', 'a2', 'b1']);
  });

  it('should go back to a higher source when it gets a job', async () => {
    const done: string[] = [];
    const analyses = ['a1'];
    const coach: JobSource = {
      next: async () => {
        if (done.includes('c1')) return undefined;
        return { label: 'c1', run: async () => void (done.push('c1'), analyses.push('a2')) };
      },
    };
    const worker = createBackgroundWorker({
      sources: [queueSource(analyses, done), coach],
      log: () => undefined,
      autoRun: false,
    });

    await worker.runUntilIdle();

    expect(done).toEqual(['a1', 'c1', 'a2']);
  });

  it('should not run on a kick in tests', async () => {
    const lookups: string[] = [];
    const worker = createBackgroundWorker({
      sources: [{ next: async () => void lookups.push('next') }],
      log: () => undefined,
      autoRun: false,
    });

    // a run looks for work at once, before its first await
    worker.kick();
    const afterKick = [...lookups];
    await worker.runUntilIdle();

    expect(afterKick).toEqual([]);
    expect(lookups).toEqual(['next']);
  });

  it('should run on a kick when automatic and report the running job', async () => {
    const blocked = heldJob('analyse g1');
    const jobs: Job[] = [blocked.job];
    const worker = createBackgroundWorker({
      sources: [{ next: async () => jobs.shift() }],
      log: () => undefined,
      autoRun: true,
    });

    worker.kick();
    await blocked.started;
    const whileRunning = worker.current()?.label;
    blocked.release();
    await worker.runUntilIdle();

    expect(whileRunning).toBe('analyse g1');
    expect(worker.current()).toBeUndefined();
  });

  it('should log a job that throws and stop until the next kick', async () => {
    const logs: string[] = [];
    let calls = 0;
    const worker = createBackgroundWorker({
      sources: [
        {
          next: async () => {
            calls += 1;
            return { label: 'bad', run: async () => Promise.reject(new Error('disk full')) };
          },
        },
      ],
      log: (message) => logs.push(message),
      autoRun: false,
    });

    await worker.runUntilIdle();

    expect(logs).toEqual(['background job bad failed: disk full']);
    expect(calls).toBe(1);
  });

  it('should stop after the running job', async () => {
    const done: string[] = [];
    const first = heldJob('a1', () => done.push('a1'));
    const jobs: Job[] = [first.job, { label: 'a2', run: async () => void done.push('a2') }];
    const worker = createBackgroundWorker({
      sources: [{ next: async () => jobs.shift() }],
      log: () => undefined,
      autoRun: false,
    });

    const running = worker.runUntilIdle();
    await first.started;
    const stopped = worker.stop();
    first.release();
    await Promise.all([running, stopped]);

    expect(done).toEqual(['a1']);
  });

  it('should look again when kicked while finding no work', async () => {
    const done: string[] = [];
    const jobs: Job[] = [];
    let asked = 0;
    const worker = createBackgroundWorker({
      sources: [
        {
          next: async () => {
            asked += 1;
            if (asked > 1) return jobs.shift();
            // a job arrives, and kicks, right after the source was found empty
            jobs.push({ label: 'late', run: async () => void done.push('late') });
            void worker.runUntilIdle();
            return undefined;
          },
        },
      ],
      log: () => undefined,
      autoRun: false,
    });

    await worker.runUntilIdle();

    expect(done).toEqual(['late']);
  });

  it('should run one job at a time when kicked while working', async () => {
    const started: string[] = [];
    const lookups: string[] = [];
    const first = heldJob('a1');
    const jobs: Job[] = [first.job, { label: 'a2', run: async () => void started.push('a2') }];
    const worker = createBackgroundWorker({
      sources: [
        {
          next: async () => {
            lookups.push('next');
            return jobs.shift();
          },
        },
      ],
      log: () => undefined,
      autoRun: true,
    });

    worker.kick();
    await first.started;
    started.push('a1');
    // a second run would look for work at once, before its first await
    worker.kick();
    const lookupsWhileRunning = [...lookups];
    first.release();
    await worker.runUntilIdle();

    expect(lookupsWhileRunning).toEqual(['next']);
    expect(started).toEqual(['a1', 'a2']);
  });

  it('should log a source that fails to find work and look again at the next kick', async () => {
    const done: string[] = [];
    const logs: string[] = [];
    const failing = { calls: 0 };
    const flaky: JobSource = {
      next: async () => {
        failing.calls += 1;
        if (failing.calls === 1) throw new Error('corrupt row');
        return undefined;
      },
    };
    const worker = createBackgroundWorker({
      sources: [flaky, queueSource(['b1'], done)],
      log: (message) => logs.push(message),
      autoRun: false,
    });

    await worker.runUntilIdle();
    await worker.runUntilIdle();

    expect(logs).toEqual(['background work failed: corrupt row']);
    expect(done).toEqual(['b1']);
  });
});

/** Hands out `labels` in order; each job records its label in `done`. */
function queueSource(labels: string[], done: string[]): JobSource {
  return {
    next: async () => {
      const label = labels.shift();
      return label === undefined ? undefined : { label, run: async () => void done.push(label) };
    },
  };
}

/** A job that runs until released; `started` resolves once it runs. `onRelease` runs as it finishes. */
function heldJob(label: string, onRelease: () => void = () => undefined) {
  const start = deferred();
  const held = deferred();
  const job: Job = {
    label,
    run: async () => {
      start.resolve();
      await held.promise;
      onRelease();
    },
  };
  return { job, started: start.promise, release: () => held.resolve() };
}
