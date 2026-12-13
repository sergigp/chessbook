import { describe, expect, it } from 'vitest';
import { clockControlOf, pgnClockControl, pgnClocks } from './pgn-clocks';

describe('pgnClocks', () => {
  it('should read Chess.com clocks with tenths', () => {
    const pgn = '1. e4 {[%clk 0:09:58.5]} 1... e5 {[%clk 0:09:59.9]} 2. Nf3 {[%clk 0:09:45]} *';

    expect([...pgnClocks(pgn)]).toEqual([
      [1, 598.5],
      [2, 599.9],
      [3, 585],
    ]);
  });

  it('should read Lichess clocks next to evals', () => {
    const pgn = '1. e4 { [%eval 0.17] [%clk 0:03:00] } e5 { [%clk 0:02:58] } *';

    expect([...pgnClocks(pgn)]).toEqual([
      [1, 180],
      [2, 178],
    ]);
  });

  it('should leave a game without clocks empty', () => {
    expect(pgnClocks('1. e4 e5 { good } *').size).toBe(0);
  });

  it('should read the clock from a later comment of the move', () => {
    expect([...pgnClocks('1. e4 { good } { [%clk 0:01:00] } *')]).toEqual([[1, 60]]);
  });

  it('should read nothing from an empty PGN', () => {
    expect(pgnClocks('').size).toBe(0);
  });
});

describe('pgnClockControl', () => {
  it('should read base and increment', () => {
    expect(pgnClockControl('[TimeControl "600+5"]\n\n1. e4 *')).toEqual({ baseSeconds: 600, incrementSeconds: 5 });
  });

  it('should read a base without increment', () => {
    expect(pgnClockControl('[TimeControl "180"]\n\n1. e4 *')).toEqual({ baseSeconds: 180, incrementSeconds: 0 });
  });

  it('should not read correspondence or unknown controls', () => {
    expect(['1/259200', '-', '?'].map((tc) => pgnClockControl(`[TimeControl "${tc}"]\n\n1. e4 *`))).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('should read fractional base and increment', () => {
    expect(pgnClockControl('[TimeControl "15.25+10.75"]\n\n1. e4 *')).toEqual({
      baseSeconds: 15.25,
      incrementSeconds: 10.75,
    });
  });

  it('should read a control padded with spaces', () => {
    expect(pgnClockControl('[TimeControl " 300+3 "]\n\n1. e4 *')).toEqual({ baseSeconds: 300, incrementSeconds: 3 });
  });

  it('should not read a control without base time or without PGN', () => {
    expect([pgnClockControl('[TimeControl "0+1"]\n\n1. e4 *'), pgnClockControl('')]).toEqual([undefined, undefined]);
  });
});

describe('clockControlOf', () => {
  it('should read a header value already taken from the PGN', () => {
    expect([clockControlOf('600+5'), clockControlOf(undefined)]).toEqual([
      { baseSeconds: 600, incrementSeconds: 5 },
      undefined,
    ]);
  });
});
