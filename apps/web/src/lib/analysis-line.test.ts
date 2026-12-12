import { describe, expect, it } from 'vitest';
import { START_EPD } from '@chessbook/domain/chess/epd';
import { Uci } from '@chessbook/domain/chess/uci';
import { analysisLine, goToAnalysisPly, playAnalysisMoves } from './analysis-line';

const [e4, e5, nf3, d4] = ['e2e4', 'e7e5', 'g1f3', 'd2d4'].map((uci) => Uci.parse(uci)) as [Uci, Uci, Uci, Uci];

describe('analysis line', () => {
  it('should play a move after the shown ply', () => {
    expect(playAnalysisMoves(analysisLine(START_EPD, [e4], 1), [e5])).toEqual(analysisLine(START_EPD, [e4, e5], 2));
  });

  it('should keep the line if the next move is played', () => {
    expect(playAnalysisMoves(analysisLine(START_EPD, [e4, e5], 0), [e4])).toEqual(analysisLine(START_EPD, [e4, e5], 1));
  });

  it('should replace the rest of the line with another move', () => {
    expect(playAnalysisMoves(analysisLine(START_EPD, [e4, e5], 0), [d4])).toEqual(analysisLine(START_EPD, [d4], 1));
  });

  it('should play several moves and show the first', () => {
    expect(playAnalysisMoves(analysisLine(START_EPD, [e4, e5], 1), [e5, nf3])).toEqual(
      analysisLine(START_EPD, [e4, e5, nf3], 2),
    );
  });

  it('should start an empty line at its position', () => {
    expect(analysisLine(START_EPD)).toEqual({ start: START_EPD, moves: [], ply: 0 });
  });

  it('should keep the line if no move is played', () => {
    const line = analysisLine(START_EPD, [e4, e5], 1);

    expect(playAnalysisMoves(line, [])).toEqual(line);
  });

  it('should go to a ply within the line', () => {
    const line = analysisLine(START_EPD, [e4, e5], 1);

    expect([goToAnalysisPly(line, 2), goToAnalysisPly(line, 5), goToAnalysisPly(line, -1)]).toEqual([
      analysisLine(START_EPD, [e4, e5], 2),
      analysisLine(START_EPD, [e4, e5], 2),
      analysisLine(START_EPD, [e4, e5], 0),
    ]);
  });
});
