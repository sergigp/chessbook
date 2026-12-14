import type { Side } from '@chessbook/domain/chess/side';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';

/** `Accuracy 90.8% you 89.0% A_R_S_H_O` */
export function accuracyLine(result: GameAnalysisResult, side: Side, opponent: string): string {
  const other = side === 'white' ? 'black' : 'white';
  const { accuracy } = result;
  return `Accuracy ${accuracy[side].toFixed(1)}% you ${accuracy[other].toFixed(1)}% ${opponent}`;
}
