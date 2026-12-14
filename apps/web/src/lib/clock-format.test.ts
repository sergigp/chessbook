import { describe, expect, it } from 'vitest';
import { formatClock, formatSpent } from './clock-format';

describe('clock format', () => {
  it('should format minutes, hours and tenths under ten seconds', () => {
    expect([97, 600, 3723, 9.5, 0].map(formatClock)).toEqual(['1:37', '10:00', '1:02:03', '0:09.5', '0:00.0']);
  });

  it('should format time spent in seconds and minutes', () => {
    expect([2, 21.6, 65, 600].map(formatSpent)).toEqual(['2s', '22s', '1m 05s', '10m 00s']);
  });

  it('should switch format at ten seconds and at a minute spent', () => {
    expect([formatClock(10), formatSpent(60)]).toEqual(['0:10', '1m 00s']);
  });
});
