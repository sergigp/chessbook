import { describe, expect, it } from 'vitest';
import { FAILED_RETRY_MS, needsWork } from './needs-work';

const NOW = new Date('2026-12-01T12:00:00.000Z').getTime();
const at = (msAgo: number) => new Date(NOW - msAgo).toISOString();

describe('needs work', () => {
  it('should run work never stored', () => {
    expect(needsWork(undefined, NOW)).toBe(true);
  });

  it('should run work waiting or interrupted', () => {
    expect(
      (['queued', 'analysing', 'pending', 'writing'] as const).map((status) =>
        needsWork({ status, updatedAt: at(0) }, NOW),
      ),
    ).toEqual([true, true, true, true]);
  });

  it('should skip finished work', () => {
    expect(needsWork({ status: 'done', updatedAt: at(FAILED_RETRY_MS * 10) }, NOW)).toBe(false);
  });

  it('should retry failed work only an hour after the failure', () => {
    expect([
      needsWork({ status: 'failed', updatedAt: at(FAILED_RETRY_MS - 1) }, NOW),
      needsWork({ status: 'failed', updatedAt: at(FAILED_RETRY_MS) }, NOW),
    ]).toEqual([false, true]);
  });
});
