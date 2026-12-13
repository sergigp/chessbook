import { z } from 'zod';
import { AnalysisStatus } from './analysis-status';

/** The analysis as the game list shows it: my numbers once done. */
export const AnalysisListSummary = z.object({
  status: AnalysisStatus,
  accuracy: z.number().optional(),
  opponentAccuracy: z.number().optional(),
  blunders: z.number().int().optional(),
  mistakes: z.number().int().optional(),
  inaccuracies: z.number().int().optional(),
});
export type AnalysisListSummary = z.infer<typeof AnalysisListSummary>;
