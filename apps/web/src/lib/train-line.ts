import type { Score } from '@chessbook/domain/chess/score';
import type { EngineLine } from '../adapters/stockfish-engine';

/** Depth every position of a game is scored at. */
export const SCREEN_DEPTH = 12;
/** Depth of the searches that build a forcing line. */
export const LINE_DEPTH = 16;
/** Depth an unknown training move is checked at. */
export const CHECK_DEPTH = 12;

export interface LineDraft {
  readonly epd: string;
  readonly maxMoves: number;
  readonly moves: readonly string[];
  readonly scores: readonly Score[];
}

/** Position to search next for the draft. */
export function lineSearchEpd(draft: LineDraft): string {
  return draft.epd;
}

/** Adds a search (multi-PV, best first) of `lineSearchEpd(draft)`; `done` once the line is complete. */
export function extendLine(
  draft: LineDraft,
  _lines: readonly EngineLine[],
): { readonly draft: LineDraft; readonly done: boolean } {
  return { draft, done: true };
}
