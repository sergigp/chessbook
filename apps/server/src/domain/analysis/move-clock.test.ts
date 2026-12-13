import { describe, expect, it } from 'vitest';
import { moveClock } from './move-clock';

const tenMinutes = { baseSeconds: 600, incrementSeconds: 0 };

describe('move clock', () => {
  it('should measure the time spent since my previous move', () => {
    const clocks = new Map([
      [1, 598],
      [2, 599],
      [3, 585],
    ]);

    expect(moveClock(clocks, 2, tenMinutes)).toEqual({ clock: 585, spent: 13 });
  });

  it('should measure a first move from the base time and add the increment', () => {
    expect(moveClock(new Map([[2, 597.5]]), 1, { baseSeconds: 600, incrementSeconds: 5 })).toEqual({
      clock: 597.5,
      spent: 7.5,
    });
  });

  it('should keep only the clock when the time spent is unknown or negative', () => {
    expect([moveClock(new Map([[1, 590]]), 0, undefined), moveClock(new Map([[1, 610]]), 0, tenMinutes)]).toEqual([
      { clock: 590 },
      { clock: 610 },
    ]);
  });

  it('should know nothing without clocks', () => {
    expect(moveClock(new Map(), 4, tenMinutes)).toEqual({});
  });

  it('should measure the time spent without a time control', () => {
    const clocks = new Map([
      [1, 598],
      [3, 590],
    ]);

    expect(moveClock(clocks, 2, undefined)).toEqual({ clock: 590, spent: 8 });
  });

  it('should keep an instant move as zero seconds spent', () => {
    expect(moveClock(new Map([[1, 600]]), 0, tenMinutes)).toEqual({ clock: 600, spent: 0 });
  });
});
