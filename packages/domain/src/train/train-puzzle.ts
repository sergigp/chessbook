import { z } from 'zod';
import { Epd } from '../chess/epd';
import { San } from '../chess/san';
import { Score } from '../chess/score';
import { Side } from '../chess/side';
import { Uci } from '../chess/uci';
import { ScoredMove } from './scored-move';
import { TrainPuzzleGame } from './train-puzzle-game';
import { TrainPuzzleKind } from './train-puzzle-kind';

export const TrainPuzzle = z.object({
  id: Epd,
  kind: TrainPuzzleKind,
  game: TrainPuzzleGame,
  mySide: Side,
  /** game moves from the start to the position */
  line: z.array(Uci),
  playedUci: Uci,
  playedSan: San,
  solution: z.array(Uci).min(1).max(5),
  /** best score (White's view) at each move of mine in `solution`; empty for opening positions */
  bestScores: z.array(Score),
  /** opening positions: every accepted repertoire move */
  repertoireUcis: z.array(Uci),
  /** moves from the position whose resulting position is scored */
  knownMoves: z.array(ScoredMove),
});
export type TrainPuzzle = z.infer<typeof TrainPuzzle>;
