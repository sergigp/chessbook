import type { Side } from '@chessbook/domain/chess/side';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { PositionScore } from '@chessbook/domain/games/position-score';
import { classify, type Thresholds } from './classification';

/**
 * `result` with each move of `opponent` classified (`classify`) from the stored `positions` before and after it: the
 * mover's win % from `winWhite`, best when its UCI is the position's `bestUci`. My moves are left as stored.
 */
export function withOpponentClassifications(
  result: GameAnalysisResult,
  opponent: Side,
  thresholds: Thresholds,
): GameAnalysisResult {
  // games start from the initial position: White plays the even plies
  const first = opponent === 'white' ? 0 : 1;
  const winOf = ({ winWhite }: PositionScore) => (opponent === 'white' ? winWhite : 100 - winWhite);
  const moves = result.moves.map((move, index) => {
    const before = result.positions[index];
    const after = result.positions[index + 1];
    if (index % 2 !== first || !before || !after) return move;
    const isBest = before.bestUci === move.uci;
    return { ...move, classification: classify(winOf(before), winOf(after), isBest, thresholds) };
  });
  return { ...result, moves };
}
