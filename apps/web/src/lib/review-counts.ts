import type { Side } from '@chessbook/domain/chess/side';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { MoveClassification } from '@chessbook/domain/games/move-classification';

export interface ReviewCount {
  readonly label: string;
  readonly classification: MoveClassification;
}

export function reviewCounts(result: GameAnalysisResult, side: Side): ReviewCount[] {
  return [];
}

/** `Accuracy 90.8% you 89.0% A_R_S_H_O` */
export function accuracyLine(result: GameAnalysisResult, side: Side, opponent: string): string {
  return '';
}
