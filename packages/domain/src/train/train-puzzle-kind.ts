import { z } from 'zod';

export const TrainPuzzleKind = z.enum(['blunder', 'missed-chance', 'ordinary', 'opening']);
export type TrainPuzzleKind = z.infer<typeof TrainPuzzleKind>;
