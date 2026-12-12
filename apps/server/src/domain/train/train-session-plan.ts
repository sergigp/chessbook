import type { Epd } from '@chessbook/domain/chess/epd';
import { TrainPuzzleKind } from '@chessbook/domain/train/train-puzzle-kind';
import { SESSION_MIX, SESSION_SIZE } from '@chessbook/domain/train/train-thresholds';
import type { RandomSource } from '../practice/practice-engine';
import type { TrainCard } from './train-card';
import type { TrainPosition } from './train-catalog';

/** Due positions by SESSION_MIX (answered first by due time, then new by newest game), short kinds filled, shuffled. */
export function planTrainSession(
  positions: readonly TrainPosition[],
  cards: ReadonlyMap<Epd, TrainCard>,
  now: Date,
  random: RandomSource,
): TrainPosition[] {
  const due = positions
    .filter(({ candidate }) => isTrainDue(cards.get(candidate.epd), now))
    .toSorted((a, b) => bySessionOrder(a, b, cards));
  const mixed = TrainPuzzleKind.options.flatMap((kind) =>
    due.filter(({ candidate }) => candidate.kind === kind).slice(0, SESSION_MIX[kind]),
  );
  const filling = due.filter((position) => !mixed.includes(position)).slice(0, SESSION_SIZE - mixed.length);
  return shuffled([...mixed, ...filling], random);
}

function bySessionOrder(a: TrainPosition, b: TrainPosition, cards: ReadonlyMap<Epd, TrainCard>): number {
  const [first, second] = [cards.get(a.candidate.epd)?.dueAt, cards.get(b.candidate.epd)?.dueAt];
  if (first !== undefined && second !== undefined) return first.localeCompare(second);
  if (first !== undefined || second !== undefined) return first === undefined ? 1 : -1;
  return b.game.playedAt.localeCompare(a.game.playedAt);
}

function shuffled<T>(items: readonly T[], random: RandomSource): T[] {
  return items
    .map((item) => ({ item, key: random() }))
    .toSorted((a, b) => a.key - b.key)
    .map(({ item }) => item);
}

export function isTrainDue(card: TrainCard | undefined, now: Date): boolean {
  return card === undefined || new Date(card.dueAt) <= now;
}
