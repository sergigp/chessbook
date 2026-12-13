import { describe, expect, it } from 'vitest';
import { toMoveRows, variationCells, variationRowIndex } from './move-rows';

describe('toMoveRows', () => {
  it('should pair moves into numbered rows', () => {
    expect(toMoveRows(['e4', 'e5', 'Nf3'])).toEqual([
      {
        moveNumber: 1,
        white: { san: 'e4', ply: 1, placeholder: false },
        black: { san: 'e5', ply: 2, placeholder: false },
      },
      { moveNumber: 2, white: { san: 'Nf3', ply: 3, placeholder: false } },
    ]);
  });

  it('should append the placeholder for the move being asked', () => {
    expect(toMoveRows(['e4', 'e5', 'Nf3'], { placeholder: true })).toEqual([
      {
        moveNumber: 1,
        white: { san: 'e4', ply: 1, placeholder: false },
        black: { san: 'e5', ply: 2, placeholder: false },
      },
      {
        moveNumber: 2,
        white: { san: 'Nf3', ply: 3, placeholder: false },
        black: { san: '＿', ply: 4, placeholder: true },
      },
    ]);
  });

  it('should start a row with black if the line starts on black to move', () => {
    expect(toMoveRows(['e5', 'Nf3'], { startPly: 1 })).toEqual([
      { moveNumber: 1, black: { san: 'e5', ply: 2, placeholder: false } },
      { moveNumber: 2, white: { san: 'Nf3', ply: 3, placeholder: false } },
    ]);
  });

  it('should show only the placeholder for an empty line', () => {
    expect(toMoveRows([], { placeholder: true })).toEqual([
      { moveNumber: 1, white: { san: '＿', ply: 1, placeholder: true } },
    ]);
  });

  it("should number a variation from Black's move", () => {
    expect(variationCells(['c5', 'Nf3', 'd6'], 1)).toEqual([
      { label: '1…c5', san: 'c5', ply: 1 },
      { label: '2.Nf3', san: 'Nf3', ply: 2 },
      { label: 'd6', san: 'd6', ply: 3 },
    ]);
  });

  it("should number a variation from White's move", () => {
    expect(variationCells(['d3', 'Nc6'], 4)).toEqual([
      { label: '3.d3', san: 'd3', ply: 1 },
      { label: 'Nc6', san: 'Nc6', ply: 2 },
    ]);
  });

  it('should place the variation after the row of the move it replaces', () => {
    const rows = toMoveRows(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5']);

    expect([0, 1, 2, 3].map((fromPly) => variationRowIndex(rows, fromPly))).toEqual([0, 0, 1, 1]);
  });

  it('should place the variation after the row of the move it replaces if the rows start with Black', () => {
    const rows = toMoveRows(['e5', 'Nf3', 'Nc6'], { startPly: 1 });

    expect([1, 2, 3].map((fromPly) => variationRowIndex(rows, fromPly))).toEqual([0, 1, 1]);
  });

  it('should place a variation from the last position after the last row', () => {
    expect(variationRowIndex(toMoveRows(['e4', 'e5', 'Bc4']), 3)).toBe(1);
  });
});
