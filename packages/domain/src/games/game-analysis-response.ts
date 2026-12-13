import { z } from 'zod';
import { AnalysisStatus } from './analysis-status';
import { GameAnalysisResult } from './game-analysis-result';
import { GameCoach } from './game-coach';

/** `GET /api/games/:gameId/analysis`: `none` for a game outside the backlog that nobody asked to analyse. */
export const GameAnalysisResponse = z.object({
  status: z.union([AnalysisStatus, z.literal('none')]),
  result: GameAnalysisResult.optional(),
  /** AI coach texts; absent while the engine analysis is not done */
  coach: GameCoach.optional(),
});
export type GameAnalysisResponse = z.infer<typeof GameAnalysisResponse>;
