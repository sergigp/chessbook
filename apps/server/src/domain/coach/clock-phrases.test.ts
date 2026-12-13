import { describe, expect, it } from 'vitest';
import { formatSeconds, timeControlPhrase, timeNote } from './clock-phrases';

describe('clock phrases', () => {
  it('should note a quick move, a long think and a low clock', () => {
    expect([timeNote(4, 120, 20), timeNote(90, 200, 20), timeNote(15, 20, 10), timeNote(undefined, 20, 10)]).toEqual([
      ' (took 4s, played quickly)',
      ' (took 1m30s, a long think)',
      ' (took 15s; only 20s left on the clock)',
      '',
    ]);
  });

  it('should phrase whole-minute and second time controls', () => {
    expect([
      timeControlPhrase({ baseSeconds: 60, incrementSeconds: 0 }),
      timeControlPhrase({ baseSeconds: 90, incrementSeconds: 1 }),
      timeControlPhrase({ baseSeconds: 30, incrementSeconds: 0 }),
      timeControlPhrase({ baseSeconds: 0, incrementSeconds: 1 }),
      timeControlPhrase(undefined),
    ]).toEqual(['1+0 (1 min/side)', '90s+1 (90s/side)', '30s+0 (30s/side)', '0s+1 (0s/side)', '']);
  });

  it('should format think times in seconds below a minute', () => {
    expect([formatSeconds(59.4), formatSeconds(60), formatSeconds(65), formatSeconds(-3)]).toEqual([
      '59s',
      '1m00s',
      '1m05s',
      '0s',
    ]);
  });

  it('should judge a think time against the game average and the clock', () => {
    expect([
      timeNote(10, undefined, undefined),
      timeNote(5, 30, undefined),
      timeNote(0, 20, 0),
      timeNote(60, 200, 20),
      timeNote(45, 200, 20),
      timeNote(20, 200, 5),
      timeNote(15, 200, 50),
      timeNote(16, 200, 50),
    ]).toEqual([
      ' (took 10s, played quickly)',
      ' (took 5s; only 30s left on the clock)',
      ' (took 0s; only 20s left on the clock)',
      ' (took 1m00s, a long think)',
      ' (took 45s)',
      ' (took 20s)',
      ' (took 15s, played quickly)',
      ' (took 16s)',
    ]);
  });
});
