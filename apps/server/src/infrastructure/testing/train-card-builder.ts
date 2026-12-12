import { START_EPD } from '@chessbook/domain/chess/epd';
import type { z } from 'zod';
import { TrainCard } from '../../domain/train/train-card';

/** A valid new card of the start position due before the test start; override any field. */
export function aTrainCard(overrides: Partial<z.input<typeof TrainCard>> = {}): TrainCard {
  return TrainCard.parse({
    epd: START_EPD,
    state: 0,
    stability: 0,
    difficulty: 0,
    dueAt: '2026-11-30T12:00:00.000Z',
    reps: 0,
    lapses: 0,
    learningSteps: 0,
    scheduledDays: 0,
    ...overrides,
  });
}
