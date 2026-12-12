import { describe, expect, it } from 'vitest';
import { START_EPD } from '../chess/epd';
import { TrainLine } from './train-line';

const MOVES = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'd2d3'];
const SCORE = { cp: 10 };

describe('TrainLine', () => {
  it('should accept a line ending on my move with a score per move of mine', () => {
    const line = { epd: START_EPD, moves: MOVES.slice(0, 3), scores: [SCORE, SCORE] };

    expect(TrainLine.safeParse(line).data).toEqual(line);
  });

  it('should reject an even number of moves', () => {
    expect(parse(MOVES.slice(0, 2), 1)).toEqual(false);
  });

  it('should reject scores that do not match', () => {
    expect(parse(MOVES.slice(0, 3), 1)).toEqual(false);
  });

  it('should reject more than five moves', () => {
    expect(parse(MOVES, 4)).toEqual(false);
  });
});

function parse(moves: readonly string[], scores: number): boolean {
  return TrainLine.safeParse({ epd: START_EPD, moves, scores: Array.from({ length: scores }, () => SCORE) }).success;
}
