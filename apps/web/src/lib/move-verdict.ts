import type { Score } from '@chessbook/domain/chess/score';
import type { Uci } from '@chessbook/domain/chess/uci';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { MoveClassification } from '@chessbook/domain/games/move-classification';

export interface MoveVerdict {
  readonly played: { readonly san: string; readonly classification: MoveClassification; readonly score: Score };
  /** absent when the move played was the engine's best */
  readonly best?: { readonly san: string; readonly score: Score; readonly line: string } | undefined;
}

/** Verdict on game move `ply` (1 = White's first) from the stored analysis; undefined at ply 0 or unclassified. */
export function moveVerdict(result: GameAnalysisResult, moves: readonly Uci[], ply: number): MoveVerdict | undefined {
  return undefined;
}
