import { z } from 'zod';
import { TrainPuzzle } from './train-puzzle';

export const TrainSession = z.object({ streak: z.number().int().min(0), puzzles: z.array(TrainPuzzle) });
export type TrainSession = z.infer<typeof TrainSession>;
