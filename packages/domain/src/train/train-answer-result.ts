import { z } from 'zod';

export const TrainAnswerResult = z.object({ streak: z.number().int().min(0), dueAt: z.iso.datetime() });
export type TrainAnswerResult = z.infer<typeof TrainAnswerResult>;
