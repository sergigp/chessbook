import { Epd } from '@chessbook/domain/chess/epd';
import { isSolved, TrainGrade } from '@chessbook/domain/train/train-grade';
import { z } from 'zod';

export const TrainAnswerLog = z.object({ epd: Epd, grade: TrainGrade, answeredAt: z.iso.datetime() });
export type TrainAnswerLog = z.infer<typeof TrainAnswerLog>;

/** Consecutive solved answers ending with the newest. */
export function trainStreak(newestFirst: readonly TrainAnswerLog[]): number {
  const broken = newestFirst.findIndex(({ grade }) => !isSolved(grade));
  return broken < 0 ? newestFirst.length : broken;
}
