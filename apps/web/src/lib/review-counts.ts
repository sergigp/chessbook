import type { Side } from '@chessbook/domain/chess/side';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { MoveClassification } from '@chessbook/domain/games/move-classification';
import { countLabel } from './analysis-labels';

export interface ReviewCount {
  readonly label: string;
  readonly classification: MoveClassification;
}

/** My blunders, mistakes, inaccuracies and best moves. */
export function reviewCounts(result: GameAnalysisResult, side: Side): ReviewCount[] {
  const { blunders, mistakes, inaccuracies } = result.counts[side];
  const parity = side === 'white' ? 0 : 1;
  const best = result.moves.filter((move, index) => index % 2 === parity && move.classification === 'best').length;
  return [
    { label: countLabel(blunders, 'blunder', 'blunders'), classification: 'blunder' },
    { label: countLabel(mistakes, 'mistake', 'mistakes'), classification: 'mistake' },
    { label: countLabel(inaccuracies, 'inaccuracy', 'inaccuracies'), classification: 'inaccuracy' },
    { label: `${best} best`, classification: 'best' },
  ];
}

/** `Accuracy 90.8% you 89.0% A_R_S_H_O` */
export function accuracyLine(result: GameAnalysisResult, side: Side, opponent: string): string {
  const other = side === 'white' ? 'black' : 'white';
  const { accuracy } = result;
  return `Accuracy ${accuracy[side].toFixed(1)}% you ${accuracy[other].toFixed(1)}% ${opponent}`;
}
