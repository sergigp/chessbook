import { epdAfterLine, playUci } from '@chessbook/domain/chess/position';
import type { Score } from '@chessbook/domain/chess/score';
import type { Uci } from '@chessbook/domain/chess/uci';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { MoveClassification } from '@chessbook/domain/games/move-classification';
import { formatFigurineLine } from './engine-line';

export interface MoveVerdict {
  readonly played: { readonly san: string; readonly classification: MoveClassification; readonly score: Score };
  /** absent when the move played was the engine's best */
  readonly best?: { readonly san: string; readonly score: Score; readonly line: string } | undefined;
}

/** Verdict on game move `ply` (1 = White's first) from the stored analysis; undefined at ply 0 or unclassified. */
export function moveVerdict(result: GameAnalysisResult, moves: readonly Uci[], ply: number): MoveVerdict | undefined {
  const move = result.moves[ply - 1];
  const before = result.positions[ply - 1];
  const after = result.positions[ply];
  if (!move?.classification || !before || !after) return undefined;
  const played = { san: move.san, classification: move.classification, score: after.score };
  const { bestUci, score, pv } = before;
  const epd = epdAfterLine(moves.slice(0, ply - 1));
  const best = bestUci && epd && bestUci !== move.uci ? playUci(epd, bestUci) : undefined;
  if (!best || !epd) return { played };
  return { played, best: { san: best.san, score, line: formatFigurineLine(epd, pv ?? [best.uci], ply - 1) } };
}
