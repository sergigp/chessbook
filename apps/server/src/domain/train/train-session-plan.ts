import type { Epd } from '@chessbook/domain/chess/epd';
import type { RandomSource } from '../practice/practice-engine';
import type { TrainCard } from './train-card';
import type { TrainPosition } from './train-catalog';

/** Due positions by SESSION_MIX (answered first by due time, then new by newest game), short kinds filled, shuffled. */
export function planTrainSession(
  _positions: readonly TrainPosition[],
  _cards: ReadonlyMap<Epd, TrainCard>,
  _now: Date,
  _random: RandomSource,
): TrainPosition[] {
  return [];
}

export function isTrainDue(_card: TrainCard | undefined, _now: Date): boolean {
  return false;
}
