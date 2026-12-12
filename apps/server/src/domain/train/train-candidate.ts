import { Epd } from '@chessbook/domain/chess/epd';
import type { PlayedMove } from '@chessbook/domain/chess/position';
import type { Score } from '@chessbook/domain/chess/score';
import { TrainPuzzleKind } from '@chessbook/domain/train/train-puzzle-kind';
import { z } from 'zod';
import type { Game } from '../games/game';
import { GameId } from '../games/game-id';

export const TrainCandidate = z.object({
  epd: Epd,
  kind: TrainPuzzleKind,
  gameId: GameId,
  /** index of my move in the game's plies, so also the number of moves before the position */
  ply: z.number().int().min(0),
});
export type TrainCandidate = z.infer<typeof TrainCandidate>;

/** Blunders, missed chances and picked ordinary positions of my moves, by the thresholds of `train-thresholds.ts`. */
export function engineCandidates(
  _game: Game,
  _plies: readonly PlayedMove[],
  _scores: readonly (Score | undefined)[],
): TrainCandidate[] {
  return [];
}

/** The game's opening deviation (review kind `mistake`), if any. */
export function openingCandidate(_game: Game, _plies: readonly PlayedMove[]): TrainCandidate | undefined {
  return undefined;
}
