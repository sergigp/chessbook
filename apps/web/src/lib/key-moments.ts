import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { PlyClock } from '@chessbook/domain/games/ply-clock';

export interface KeyMoment {
  readonly flag: FlaggedMove;
  /** `??` */
  readonly glyph: string;
  /** `43. h5` */
  readonly move: string;
  /** `best Kg1` */
  readonly best: string;
  /** `+4.1 → −3.8`, or the win-% drop `−18.3` */
  readonly evals: string;
  /** `1:37` */
  readonly clock?: string | undefined;
  /** `You played it in 2s with 1:37 left.` */
  readonly played?: string | undefined;
}

export function keyMoments(result: GameAnalysisResult, clocks: readonly PlyClock[] | undefined): KeyMoment[] {
  return [];
}
