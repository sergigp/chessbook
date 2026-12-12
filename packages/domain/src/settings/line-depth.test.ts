import { describe, expect, it } from 'vitest';
import { isWithinLineDepth, LINE_DEPTH_PRESETS, LineDepth } from './line-depth';

describe('LineDepth', () => {
  it.each([1, 10, 60])('should accept whole moves from 1 to 60 (%d)', (value) => {
    expect(LineDepth.safeParse(value)).toEqual({ success: true, data: value });
  });

  it('should offer 5, 7, 10, 12 and 15 moves and no limit as presets', () => {
    expect(LINE_DEPTH_PRESETS).toEqual([
      { name: '5 moves', moves: 5 },
      { name: '7 moves', moves: 7 },
      { name: '10 moves', moves: 10 },
      { name: '12 moves', moves: 12 },
      { name: '15 moves', moves: 15 },
      { name: 'No limit', moves: 60 },
    ]);
  });

  it('should accept every preset', () => {
    expect(LINE_DEPTH_PRESETS.map((preset) => LineDepth.safeParse(preset.moves).success)).toEqual([
      true,
      true,
      true,
      true,
      true,
      true,
    ]);
  });

  it.each([
    [0, 'Too small: expected number to be >=1'],
    [61, 'Too big: expected number to be <=60'],
    [7.5, 'Invalid input: expected int, received number'],
  ])('should reject %j', (value, message) => {
    expect(LineDepth.safeParse(value).error?.issues.map((issue) => issue.message)).toEqual([message]);
  });

  it('should need a position before ply twice the depth', () => {
    expect([
      isWithinLineDepth(0, 1),
      isWithinLineDepth(1, 1),
      isWithinLineDepth(2, 1),
      isWithinLineDepth(20, 10),
    ]).toEqual([true, true, false, false]);
  });
});
