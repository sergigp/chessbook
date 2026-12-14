import { describe, expect, it } from 'vitest';
import { timeUsageFacts } from './time-usage';

const HEADER =
  "The user's think time on each of their moves (time spent, then clock left after the move); use it for questions about time or the clock:";

describe('timeUsageFacts', () => {
  it('should list the three longest thinks with the earlier move first on a tie', () => {
    const facts = timeUsageFacts([
      { label: '1.e4', spent: 5, clock: 175 },
      { label: '2.Nf3', spent: 20, clock: 155 },
      { label: '3.Bc4', spent: 5, clock: 150 },
      { label: '4.O-O', spent: 20, clock: 130 },
      { label: '5.d3', spent: 1, clock: 129 },
    ]);

    expect(facts?.split('\n')).toEqual([
      HEADER,
      '1.e4 5s (2m55s left), 2.Nf3 20s (2m35s left), 3.Bc4 5s (2m30s left), 4.O-O 20s (2m10s left), 5.d3 1s (2m09s left)',
      'Longest thinks: 2.Nf3 20s, 4.O-O 20s, 1.e4 5s.',
      'Average 10s per move; 2m09s left after the last move.',
    ]);
  });

  it('should skip the longest thinks and the average if no move has a time spent', () => {
    const facts = timeUsageFacts([{ label: '1.e4', clock: 178 }]);

    expect(facts?.split('\n')).toEqual([HEADER, '1.e4 (2m58s left)', '2m58s left after the last move.']);
  });

  it('should write nothing without timed moves', () => {
    expect(timeUsageFacts([])).toBeUndefined();
  });
});
