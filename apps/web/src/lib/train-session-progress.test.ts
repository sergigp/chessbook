import { describe, expect, it } from 'vitest';
import { trainSessionProgress } from './train-session-progress';

describe('train session progress', () => {
  it('should mark finished, current and pending positions', () => {
    expect(trainSessionProgress(5, [true, false], 2).pips).toEqual(['solved', 'failed', 'current', 'todo', 'todo']);
  });

  it('should count done, solved and failed', () => {
    expect(trainSessionProgress(4, [true, false, true], 2)).toEqual({
      pips: ['solved', 'failed', 'solved', 'todo'],
      done: 3,
      solved: 2,
      failed: 1,
    });
  });

  it('should have no current position once over', () => {
    expect(trainSessionProgress(2, [false, true], undefined).pips).toEqual(['failed', 'solved']);
  });
});
