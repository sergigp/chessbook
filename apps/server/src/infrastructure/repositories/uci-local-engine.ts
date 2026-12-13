import { epdToFen, type Epd } from '@chessbook/domain/chess/epd';
import { sideToMove, toStandardUci } from '@chessbook/domain/chess/position';
import type { Evaluation } from '@chessbook/domain/explorer/evaluation';
import type { AnalysisEngine } from './uci-analysis-engine';

/** A local UCI engine (e.g. Stockfish at STOCKFISH_PATH). */
export interface LocalEngine {
  /** White-POV evaluation at a fixed depth; undefined when the engine fails or times out. */
  evaluate(epd: Epd): Promise<Evaluation | undefined>;
}

const DEFAULT_DEPTH = 16;

/** Evaluations of the shared engine pool at a fixed depth. */
export function createUciLocalEngine(engine: AnalysisEngine, depth = DEFAULT_DEPTH): LocalEngine {
  return {
    evaluate: async (epd) => {
      const analysis = await engine.analyse(epdToFen(epd), { depth }).catch(() => undefined);
      const best = analysis?.lines[0];
      if (!analysis || !best) return undefined;
      // UCI scores are from the side to move; evaluations are White POV
      const sign = sideToMove(epd) === 'white' ? 1 : -1;
      return {
        cp: 'cp' in best.score ? sign * best.score.cp : undefined,
        mate: 'mate' in best.score ? sign * best.score.mate : undefined,
        depth: analysis.depth,
        bestUci: best.pv[0] === undefined ? undefined : toStandardUci(epd, best.pv[0]),
        source: 'local',
      };
    },
  };
}
