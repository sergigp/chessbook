import { describe, expect, it } from 'vitest';
import { moveTimes } from './move-times';

describe('moveTimes', () => {
  it('should share each time against the longest move', () => {
    expect(moveTimes([{ spent: 21 }, { spent: 7 }])).toEqual([
      { label: '21s', share: 1 },
      { label: '7s', share: 1 / 3 },
    ]);
  });

  it('should skip moves without a time', () => {
    expect([moveTimes([{ clock: 5 }, { spent: 0 }]), moveTimes(undefined)]).toEqual([
      [undefined, { label: '0s', share: 0 }],
      [],
    ]);
  });
});
