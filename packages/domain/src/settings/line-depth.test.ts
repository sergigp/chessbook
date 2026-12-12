import { describe, expect, it } from 'vitest';
import { isWithinLineDepth, LINE_DEPTH_PRESETS, LineDepth } from './line-depth';

describe('LineDepth', () => {
  it.each([1, 10, 60])('should accept whole moves from 1 to 60 (%d)', (value) => {
    expect(LineDepth.safeParse(value)).toEqual({ success: true, data: value });
  });

  it('should accept every preset', () => {
    expect(LINE_DEPTH_PRESETS.map((preset) => LineDepth.safeParse(preset.moves).success)).toEqual(
      LINE_DEPTH_PRESETS.map(() => true),
    );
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
