import { z } from 'zod';
import { GameSourceName } from '../games/game-source';

export const TrainPuzzleGame = z.object({
  id: z.string(),
  source: GameSourceName,
  url: z.string(),
  playedAt: z.iso.datetime(),
  timeClass: z.string(),
  opponentName: z.string(),
  opponentRating: z.number().int().optional(),
});
export type TrainPuzzleGame = z.infer<typeof TrainPuzzleGame>;
