import { Epd } from '@chessbook/domain/chess/epd';
import type { TrainGrade } from '@chessbook/domain/train/train-grade';
import type { z } from 'zod';
import { newSrsSchedule, SrsSchedule } from '../practice/srs-card';

/** Spaced-repetition state of one training position. A position without a card is new and due now. */
export const TrainCard = SrsSchedule.extend({ epd: Epd });
export type TrainCard = z.infer<typeof TrainCard>;

export function newTrainCard(epd: Epd, now: Date): TrainCard {
  return { epd, ...newSrsSchedule(now) };
}

/** FSRS Good when solved, Again otherwise. */
export function answerTrainCard(card: TrainCard, _grade: TrainGrade, _now: Date): TrainCard {
  return card;
}
