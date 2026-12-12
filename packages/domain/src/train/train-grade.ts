import { z } from 'zod';

export const TrainGrade = z.enum(['best', 'good', 'inaccuracy', 'mistake']);
export type TrainGrade = z.infer<typeof TrainGrade>;

export function isSolved(grade: TrainGrade): boolean {
  return grade === 'best' || grade === 'good';
}
