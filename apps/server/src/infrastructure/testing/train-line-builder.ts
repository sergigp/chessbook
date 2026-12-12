import { START_EPD } from '@chessbook/domain/chess/epd';
import { TrainLine } from '@chessbook/domain/train/train-line';
import type { z } from 'zod';

/** A valid one-move line from the start position; override any field (plain strings are parsed into brands). */
export function aTrainLine(overrides: Partial<z.input<typeof TrainLine>> = {}): TrainLine {
  return TrainLine.parse({ epd: START_EPD, moves: ['e2e4'], scores: [{ cp: 30 }], ...overrides });
}
