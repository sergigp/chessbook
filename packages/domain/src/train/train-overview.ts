import { z } from 'zod';
import { TrainWork } from './train-work';

export const TrainOverview = z.object({
  totalGames: z.number().int().min(0),
  analysedGames: z.number().int().min(0),
  duePuzzles: z.number().int().min(0),
  streak: z.number().int().min(0),
  work: z.array(TrainWork),
});
export type TrainOverview = z.infer<typeof TrainOverview>;
