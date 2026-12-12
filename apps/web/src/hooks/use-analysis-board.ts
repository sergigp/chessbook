import { useState } from 'react';
import type { Epd } from '@chessbook/domain/chess/epd';
import { playLine } from '@chessbook/domain/chess/position';
import type { Uci } from '@chessbook/domain/chess/uci';
import { analysisEpd, analysisLine, goToAnalysisPly, playAnalysisMoves, type AnalysisLine } from '../lib/analysis-line';
import { useBoardNavigation } from './use-board-navigation';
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
export function useAnalysisBoard(
  start: Epd,
  { open, engineEnabled, initialMoves }: AnalysisBoardOptions,
): AnalysisBoard {
  const [state, setState] = useState<BoardState>({ open, initialMoves, line: undefined });
  // opening, closing or showing other moves starts over (state adjusted during render)
  if (state.open !== open || state.initialMoves !== initialMoves) {
    setState({ open, initialMoves, line: undefined });
  }
  const line = state.line ?? analysisLine(start, initialMoves, initialMoves ? 1 : 0);
  const epd = analysisEpd(line);
  const engine = useStockfish(epd, { enabled: open && engineEnabled, multiPv: 3 });
  const show = (next: AnalysisLine) => setState((current) => ({ ...current, line: next }));
  const goTo = (ply: number) => show(goToAnalysisPly(line, ply));
  useBoardNavigation({ ply: line.ply, maxPly: line.moves.length, enabled: open, onNavigate: goTo });

  return {
    line,
    epd,
    sans: playLine([...line.moves], start)?.map((move) => move.san) ?? [],
    engine,
    play: (moves) => show(playAnalysisMoves(line, moves)),
    goTo,
    reset: () => show(analysisLine(start)),
  };
}

interface BoardState {
  readonly open: boolean;
  readonly initialMoves: readonly Uci[] | undefined;
  /** undefined until I move on the board */
  readonly line: AnalysisLine | undefined;
}
