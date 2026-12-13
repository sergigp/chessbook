import { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { z } from 'zod';

const NONE = { blunders: 0, mistakes: 0, inaccuracies: 0 };

/** A finished analysis of `1. e4 e5` with nothing flagged; override any field. */
export function anAnalysisResult(overrides: Partial<z.input<typeof GameAnalysisResult>> = {}): GameAnalysisResult {
  return GameAnalysisResult.parse({
    depth: 16,
    engine: 'wasm',
    accuracy: { white: 100, black: 100 },
    counts: { white: NONE, black: NONE },
    positions: [
      { score: { cp: 20 }, winWhite: 51.8, bestUci: 'e2e4', pv: ['e2e4', 'e7e5'] },
      { score: { cp: 25 }, winWhite: 52.3, bestUci: 'e7e5', pv: ['e7e5'] },
      { score: { cp: 30 }, winWhite: 52.8 },
    ],
    moves: [
      { san: 'e4', uci: 'e2e4', classification: 'best', accuracy: 100 },
      { san: 'e5', uci: 'e7e5' },
    ],
    flagged: [],
    ...overrides,
  });
}
