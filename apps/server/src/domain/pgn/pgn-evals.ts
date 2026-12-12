import type { Score } from '@chessbook/domain/chess/score';
import { parseComment, parsePgn, type Evaluation as PgnEvaluation } from 'chessops/pgn';

/** `%eval` of each main-line move (keyed by the number of plies after which it holds), absent where not annotated. */
export function pgnEvals(pgn: string): ReadonlyMap<number, Score> {
  const moves = [...(parsePgn(pgn)[0]?.moves.mainline() ?? [])];
  return new Map(
    moves.flatMap((move, index) => {
      const evaluation = (move.comments ?? []).map((comment) => parseComment(comment).evaluation).find(Boolean);
      return evaluation ? [[index + 1, toScore(evaluation)] as const] : [];
    }),
  );
}

function toScore(evaluation: PgnEvaluation): Score {
  return 'mate' in evaluation ? { mate: evaluation.mate } : { cp: Math.round(evaluation.pawns * 100) };
}
