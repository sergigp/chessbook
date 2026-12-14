import type { Score } from '@chessbook/domain/chess/score';
import type { Uci } from '@chessbook/domain/chess/uci';
import type { AnalysedMove } from '@chessbook/domain/games/analysed-move';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { TrainGrade } from '@chessbook/domain/train/train-grade';
import type { GameVariation } from './game-board';

export type YourLineVerdict =
  | { readonly kind: 'graded'; readonly grade: TrainGrade; readonly text: string }
  | { readonly kind: 'checking' }
  | { readonly kind: 'unavailable' }
  /** no stored score for the game position */
  | { readonly kind: 'unknown' };

export interface YourLineInput {
  readonly moves: readonly Uci[];
  readonly result: GameAnalysisResult | undefined;
  readonly variation: GameVariation;
  /** engine score of the position after the variation's first move, once at depth ≥ 12 */
  readonly firstMoveScore: Score | undefined;
  readonly engineAvailable: boolean;
}

/** `43. Kg1 instead of 43. h5??` */
export function yourLineTitle(
  moves: readonly Uci[],
  sans: readonly string[],
  analysed: readonly AnalysedMove[] | undefined,
  variation: GameVariation,
): string {
  return '';
}

export function yourLineVerdict(input: YourLineInput): YourLineVerdict {
  return { kind: 'checking' };
}
