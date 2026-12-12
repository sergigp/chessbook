import type { TrainPuzzleKind } from './train-puzzle-kind';

/** Win-chance thresholds are in points, 0..100. */
export const RECENT_GAMES = 100;
export const DECIDED_LOW = 10;
export const DECIDED_HIGH = 90;
export const BLUNDER_MIN_DROP = 15;
export const MISSED_CHANCE_MIN_GAIN = 15;
export const MISSED_CHANCE_MIN_DROP = 10;
export const ORDINARY_MAX_LOSS = 5;
export const ORDINARY_MIN_PLY = 16;
export const ORDINARY_SPACING = 10;
export const ORDINARY_PER_GAME = 2;
export const BEST_MOVE_MAX_LOSS = 1;
export const GOOD_MOVE_MAX_LOSS = 5;
export const INACCURACY_MAX_LOSS = 10;
export const ONLY_MOVE_MIN_GAP = 10;
export const FORCING_LINE_MAX_MOVES = 3;
export const SESSION_SIZE = 10;
export const SESSION_MIX: Readonly<Record<TrainPuzzleKind, number>> = {
  blunder: 3,
  'missed-chance': 2,
  ordinary: 3,
  opening: 2,
};
