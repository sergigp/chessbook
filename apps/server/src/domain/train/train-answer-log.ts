import { Epd } from '@chessbook/domain/chess/epd';
import { TrainGrade } from '@chessbook/domain/train/train-grade';
import { z } from 'zod';

export const TrainAnswerLog = z.object({ epd: Epd, grade: TrainGrade, answeredAt: z.iso.datetime() });
export type TrainAnswerLog = z.infer<typeof TrainAnswerLog>;

/** Consecutive solved answers ending with the newest. */
export function trainStreak(_newestFirst: readonly TrainAnswerLog[]): number {
  return 0;
}
