import { z } from 'zod';
import { CoachAvailability } from './coach-availability';

/** `GET /api/analysis/status` */
export const AnalysisStatusResponse = z.object({
  engine: z.enum(['native', 'wasm']),
  queued: z.number().int(),
  /** game being analysed */
  current: z.string().optional(),
  coach: CoachAvailability,
});
export type AnalysisStatusResponse = z.infer<typeof AnalysisStatusResponse>;
