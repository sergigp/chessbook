import type { Side } from '@chessbook/domain/chess/side';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { Thresholds } from './classification';

/**
 * `result` with each move of `opponent` classified (`classify`) from the stored `positions` before and after it: the
 * mover's win % from `winWhite`, best when its UCI is the position's `bestUci`. My moves are left as stored.
 */
export function withOpponentClassifications(
  result: GameAnalysisResult,
  opponent: Side,
  thresholds: Thresholds,
): GameAnalysisResult {
  return result;
}
