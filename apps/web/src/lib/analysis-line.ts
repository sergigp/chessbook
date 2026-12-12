import type { Epd } from '@chessbook/domain/chess/epd';
import type { Uci } from '@chessbook/domain/chess/uci';
import { positionAfter } from './position-after';

/** The analysis board's single line: moves from `start` and the ply shown (0 = start). */
export interface AnalysisLine {
  readonly start: Epd;
  readonly moves: readonly Uci[];
  readonly ply: number;
}

export function analysisLine(start: Epd, moves: readonly Uci[] = [], ply = 0): AnalysisLine {
  return { start, moves, ply };
}

export function analysisEpd(line: AnalysisLine): Epd {
  return positionAfter(line.start, line.moves.slice(0, line.ply));
}

/**
 * Plays `moves` after the shown ply and shows the first: the same next move keeps the rest of the line, a different one
 * replaces it.
 */
export function playAnalysisMoves(line: AnalysisLine, moves: readonly Uci[]): AnalysisLine {
  return line;
}

export function goToAnalysisPly(line: AnalysisLine, ply: number): AnalysisLine {
  return line;
}
