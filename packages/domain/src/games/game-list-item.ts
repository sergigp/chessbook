import { z } from 'zod';
import { San } from '../chess/san';
import { Side } from '../chess/side';
import { Uci } from '../chess/uci';
import { AnalysisListSummary } from './analysis-list-summary';
import { ClockControl } from './clock-control';
import { GameEnding } from './game-ending';
import { GameSourceName } from './game-source';
import { OffBook } from './off-book';
import { PlyClock } from './ply-clock';

/** One synced game as the game list shows it. */
export const GameListItem = z.object({
  gameId: z.string(),
  source: GameSourceName,
  url: z.string(),
  playedAt: z.iso.datetime(),
  mySide: Side,
  opponent: z.string(),
  opponentRating: z.number().int().optional(),
  myRating: z.number().int().optional(),
  clockControl: ClockControl.optional(),
  ending: GameEnding.optional(),
  /** one per ply, both sides; absent when the PGN has no %clk */
  clocks: z.array(PlyClock).optional(),
  result: z.enum(['win', 'loss', 'draw']),
  openingName: z.string().optional(),
  /** every move of the game (not `Line`: games can exceed its 200-ply cap) */
  moves: z.array(Uci),
  sanMoves: z.array(San),
  /** absent when no repertoire of my side reviewed the game */
  offBook: OffBook.optional(),
  /** absent for a game outside the analysis backlog that nobody asked to analyse */
  analysis: AnalysisListSummary.optional(),
});
export type GameListItem = z.infer<typeof GameListItem>;
