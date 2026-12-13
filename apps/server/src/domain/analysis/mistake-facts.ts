import type { Epd } from '@chessbook/domain/chess/epd';
import { mistakeReason, mistakeReasonText } from '@chessbook/domain/chess/mistake-reason';
import { playUci } from '@chessbook/domain/chess/position';
import { sanLine } from '@chessbook/domain/chess/san-line';
import { opposite, type Side } from '@chessbook/domain/chess/side';
import type { MistakeFacts } from '@chessbook/domain/games/mistake-facts';
import type { EngineAnalysis, EngineLine } from './engine-analysis';
import { round1 } from '@chessbook/domain/games/round1';
import { whiteScore } from './white-score';
import { winPercent } from './win-percent';

/** An alternative this close (win %) to the best move is as good. */
export const ALTERNATIVE_GAP = 5;
/** With no close alternative, a next-best move this much worse makes the best one the only move. */
export const ONLY_MOVE_GAP = 15;
const BEST_LINE_PLIES = 8;
const REFUTATION_PLIES = 6;
const MAX_ALTERNATIVES = 2;

export interface MistakeFactsInput {
  /** who played the move */
  readonly side: Side;
  /** position before the move (`side` to move) */
  readonly epd: Epd;
  readonly moveUci: string;
  /** multi-PV search of `epd` */
  readonly before: EngineAnalysis;
  /** best line after the move (opponent to move); undefined when the move ended the game */
  readonly after: EngineLine | undefined;
}

/** Engine facts about a flagged move: best line, close alternatives, criticality, refutation and proven reason. */
export function mistakeFacts({ side, epd, moveUci, before, after }: MistakeFactsInput): MistakeFacts {
  const [best, ...others] = before.lines;
  const bestWin = best ? winPercent(best.score) : 50;
  const close = others.filter((line) => bestWin - winPercent(line.score) <= ALTERNATIVE_GAP);
  const alternatives = close.slice(0, MAX_ALTERNATIVES).flatMap((line) => {
    const san = line.pv[0] === undefined ? undefined : playUci(epd, line.pv[0])?.san;
    return san ? [{ san, winPercent: round1(winPercent(line.score)) }] : [];
  });
  const epdAfter = playUci(epd, moveUci)?.epdAfter;
  const refutation = after && epdAfter ? sanLine(epdAfter, after.pv.slice(0, REFUTATION_PLIES)) : [];
  const reason =
    best &&
    mistakeReason({
      side,
      epd,
      moveUci,
      refutationScore: after && whiteScore(after.score, opposite(side)),
      refutation: after?.pv ?? [],
      bestScore: whiteScore(best.score, side),
      bestLine: best.pv,
    });
  const criticality = close.length === 0 ? criticalityOf(bestWin, others[0]) : undefined;
  return {
    bestLine: best ? sanLine(epd, best.pv.slice(0, BEST_LINE_PLIES)) : [],
    alternatives,
    ...(criticality && { criticality }),
    refutation,
    ...(reason && { reason: mistakeReasonText(reason) }),
  };
}

function criticalityOf(bestWin: number, next: EngineLine | undefined): MistakeFacts['criticality'] {
  if (!next) return undefined;
  const gap = bestWin - winPercent(next.score);
  if (gap >= ONLY_MOVE_GAP) return 'only-move';
  return gap >= ALTERNATIVE_GAP ? 'clearly-best' : undefined;
}
