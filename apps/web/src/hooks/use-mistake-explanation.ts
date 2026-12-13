import type { Epd } from '@chessbook/domain/chess/epd';
import { playUci } from '@chessbook/domain/chess/position';
import { Uci } from '@chessbook/domain/chess/uci';
import { isSolved } from '@chessbook/domain/train/train-grade';
import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';
import { formatEngineLine } from '../lib/engine-line';
import { mistakeReason, mistakeReasonText } from '@chessbook/domain/chess/mistake-reason';
import { toScore } from '../lib/to-score';
import { mistakeScoresLabel } from '../lib/train-copy';
import { positionGrade } from '../lib/train-grade';
import { LINE_DEPTH } from '../lib/train-line';
import type { TrainState } from '../lib/train-reducer';
import { useStockfish } from './use-stockfish';
import { positionAfter } from '../lib/position-after';

export interface MistakeExplanation {
  /** `Your move Ke2: -2.00 · Best Nf3: +0.50` */
  readonly scores: string;
  /** true until both searches ended (false without the engine) */
  readonly searching: boolean;
  readonly reason?: string;
  /** my move then the engine's line, for the analysis board */
  readonly refutationMoves?: readonly Uci[];
  /** `2…d5 3.exd5 Qxd5` */
  readonly refutationText?: string;
}

/** Undefined unless the position ended failed and is not an opening position. */
export function useMistakeExplanation(puzzle: TrainPuzzle, state: TrainState): MistakeExplanation | undefined {
  const { phase, moves, step, stepGrades, moveScores } = state;
  const failed = phase === 'finished' && puzzle.kind !== 'opening' && !isSolved(positionGrade(stepGrades));
  const epd = positionAfter(puzzle.id, moves.slice(0, -1));
  const epdAfterMove = positionAfter(puzzle.id, moves);
  const refutation = useStockfish(epdAfterMove, { enabled: failed, depth: LINE_DEPTH });
  const refutationDone = failed && refutation.available && !refutation.thinking;
  const best = useStockfish(epd, { enabled: refutationDone, depth: LINE_DEPTH });
  if (!failed) return undefined;

  const moveUci = moves.at(-1) ?? '';
  const searching = refutation.available && (refutation.thinking || best.thinking);
  const pv = refutationDone ? (refutation.pv ?? []) : [];
  // plies played before the position after my move
  const startPly = puzzle.line.length + moves.length;
  const reason =
    refutationDone && !best.thinking
      ? mistakeReason({
          side: puzzle.mySide,
          epd,
          moveUci,
          refutationScore: toScore(refutation),
          refutation: pv,
          bestScore: puzzle.bestScores[step],
          bestLine: best.pv ?? [],
        })
      : undefined;
  return {
    scores: mistakeScoresLabel(
      sanOf(epd, moveUci),
      moveScores.at(-1),
      sanOf(epd, puzzle.solution[2 * step] ?? ''),
      puzzle.bestScores[step],
    ),
    searching,
    ...(reason && { reason: mistakeReasonText(reason) }),
    ...(pv.length > 0 && {
      refutationMoves: [moveUci, ...pv].map((uci) => Uci.parse(uci)),
      refutationText: formatEngineLine(epdAfterMove, pv, startPly),
    }),
  };
}

function sanOf(epd: Epd, uci: string): string {
  return playUci(epd, uci)?.san ?? uci;
}
