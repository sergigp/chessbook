import { z } from 'zod';

/** `POST /api/games/:gameId/analysis`: the game is first in the analysis queue. */
export const AnalysisRequestResponse = z.object({ status: z.literal('queued') });
export type AnalysisRequestResponse = z.infer<typeof AnalysisRequestResponse>;
