import { describe, expect, it } from 'vitest';
import { deferred } from './deferred';

describe('deferred', () => {
  it('should resolve its promise with the value given', async () => {
    const { promise, resolve } = deferred<number>();

    resolve(7);

    expect(await promise).toBe(7);
  });
});
