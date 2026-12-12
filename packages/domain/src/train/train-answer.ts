import { z } from 'zod';
import { Epd } from '../chess/epd';
import { TrainGrade } from './train-grade';

export const TrainAnswer = z.object({ puzzleId: Epd, grade: TrainGrade });
export type TrainAnswer = z.infer<typeof TrainAnswer>;
