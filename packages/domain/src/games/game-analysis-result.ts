import { z } from 'zod';
import { AnalysedMove } from './analysed-move';
import { ErrorCounts } from './error-counts';
import { FlaggedMove } from './flagged-move';
import { PositionScore } from './position-score';

/** A finished analysis. */
export const GameAnalysisResult = z.object({
  depth: z.number().int(),
  engine: z.string(),
  accuracy: z.object({ white: z.number(), black: z.number() }),
  counts: z.object({ white: ErrorCounts, black: ErrorCounts }),
  /** one per position: before each move, then the final one */
  positions: z.array(PositionScore),
  moves: z.array(AnalysedMove),
  /** my inaccuracies, mistakes and blunders in game order */
  flagged: z.array(FlaggedMove),
});
export type GameAnalysisResult = z.infer<typeof GameAnalysisResult>;
