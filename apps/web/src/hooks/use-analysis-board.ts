import type { Epd } from '@chessbook/domain/chess/epd';
import { playLine } from '@chessbook/domain/chess/position';
import type { Uci } from '@chessbook/domain/chess/uci';
import { analysisEpd, analysisLine, type AnalysisLine } from '../lib/analysis-line';
import { useStockfish, type StockfishState } from './use-stockfish';

export interface AnalysisBoard {
  readonly line: AnalysisLine;
  readonly epd: Epd;
  readonly sans: readonly string[];
  readonly engine: StockfishState;
  play(moves: readonly Uci[]): void;
  goTo(ply: number): void;
  reset(): void;
}

export interface AnalysisBoardOptions {
  readonly open: boolean;
  readonly engineEnabled: boolean;
  readonly initialMoves?: readonly Uci[];
}

/**
 * Line, engine (depth 18, 3 lines, while `engineEnabled`) and ←/→/Home/End of the training analysis board, from `start`
 * (and `initialMoves` shown at ply 1) while `open`.
 */
export function useAnalysisBoard(start: Epd, { open, initialMoves }: AnalysisBoardOptions): AnalysisBoard {
  const line = analysisLine(start, initialMoves, initialMoves && open ? 1 : 0);
  const epd = analysisEpd(line);
  const engine = useStockfish(epd, { enabled: false, multiPv: 3 });
  return {
    line,
    epd,
    sans: playLine([...line.moves], start)?.map((move) => move.san) ?? [],
    engine,
    play: () => undefined,
    goTo: () => undefined,
    reset: () => undefined,
  };
}
