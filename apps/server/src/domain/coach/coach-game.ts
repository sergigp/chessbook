import type { Side } from '@chessbook/domain/chess/side';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { Speed } from '../analysis/classification';
import type { GameResult } from '../games/game-result';

/** What the coach is told about a game: who played it, how it ended and its engine analysis. */
export interface CoachGame {
  readonly white: string;
  readonly black: string;
  readonly result: GameResult;
  readonly mySide: Side;
  readonly opening?: string | undefined;
  readonly speed: Speed;
  readonly control?: { readonly baseSeconds: number; readonly incrementSeconds: number } | undefined;
  /** PGN `Termination` header */
  readonly termination?: string | undefined;
  readonly analysis: GameAnalysisResult;
}
