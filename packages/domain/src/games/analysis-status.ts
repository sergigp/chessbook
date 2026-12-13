import { z } from 'zod';

export const AnalysisStatus = z.enum(['queued', 'analysing', 'done', 'failed']);
export type AnalysisStatus = z.infer<typeof AnalysisStatus>;
