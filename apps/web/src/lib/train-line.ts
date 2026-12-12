import type { Epd } from '@chessbook/domain/chess/epd';
import { playLine, sideToMove } from '@chessbook/domain/chess/position';
import type { Score } from '@chessbook/domain/chess/score';
import type { Uci } from '@chessbook/domain/chess/uci';
import { ONLY_MOVE_MIN_GAP } from '@chessbook/domain/train/train-thresholds';
import { winChance } from '@chessbook/domain/train/win-chance';
import type { EngineLine } from '../adapters/stockfish-engine';
import { toScore } from './to-score';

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
export function lineSearchEpd({ epd, moves }: LineDraft): string {
  return playLine([...moves] as Uci[], epd as Epd)?.at(-1)?.epdAfter ?? epd;
}

/**
 * Adds a search (multi-PV, best first) of `lineSearchEpd(draft)`; `done` once the line is complete. Until then the
 * draft's moves end with the engine's reply to answer.
 */
export function extendLine(
  draft: LineDraft,
  lines: readonly EngineLine[],
): { readonly draft: LineDraft; readonly done: boolean } {
  const [best, second] = lines;
  const [move, reply] = best?.pv ?? [];
  const score = best && toScore(best);
  const isFirst = draft.scores.length === 0;
  if (!move || !score || (!isFirst && !isOnlyMove(lineSearchEpd(draft), score, second))) return withoutReply(draft);
  const extended = { ...draft, moves: [...draft.moves, move], scores: [...draft.scores, score] };
  if (!reply || extended.scores.length >= draft.maxMoves) return { draft: extended, done: true };
  return { draft: { ...extended, moves: [...extended.moves, reply] }, done: false };
}

/** A line ends on my move: drops the reply it was waiting to answer. */
function withoutReply(draft: LineDraft): { readonly draft: LineDraft; readonly done: boolean } {
  return { draft: { ...draft, moves: draft.moves.slice(0, -1) }, done: true };
}

/** Whether every other move gives at least ONLY_MOVE_MIN_GAP less win chance than the best. */
function isOnlyMove(epd: string, best: Score, second: EngineLine | undefined): boolean {
  const other = second && toScore(second);
  if (!other) return true;
  const side = sideToMove(epd as Epd);
  return winChance(best, side) - winChance(other, side) >= ONLY_MOVE_MIN_GAP;
}
