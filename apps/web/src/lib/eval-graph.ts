import { moveNumberLabel } from '@chessbook/domain/chess/move-number';
import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { PositionScore } from '@chessbook/domain/games/position-score';
import type { MoveClassification } from '@chessbook/domain/games/move-classification';

/** Size of the graph's view box. */
export const EVAL_GRAPH_WIDTH = 600;
export const EVAL_GRAPH_HEIGHT = 100;

/** A dot on one of my flagged moves, placed in % of the graph. */
export interface EvalGraphDot {
  /** ply shown when the dot is chosen: the position after the flagged move */
  readonly ply: number;
  readonly classification: MoveClassification;
  /** `2. Bc4 blunder` */
  readonly label: string;
  readonly left: number;
  readonly top: number;
}

/** What the graph draws, in view box units, and where its dots go. */
export interface EvalGraphShape {
  /** last ply that can be shown */
  readonly lastPly: number;
  /** points of White's area (below the line) */
  readonly area: string;
  /** x of the ply on the board */
  readonly cursorX: number;
  readonly dots: readonly EvalGraphDot[];
}

/** White's winning chances over the game, with a dot on each of my flagged moves. */
export function evalGraphShape(
  positions: readonly PositionScore[],
  flagged: readonly FlaggedMove[],
  currentPly: number,
): EvalGraphShape {
  const lastPly = Math.max(positions.length - 1, 1);
  const x = (ply: number) => (ply / lastPly) * EVAL_GRAPH_WIDTH;
  const y = (winWhite: number) => EVAL_GRAPH_HEIGHT - (winWhite / 100) * EVAL_GRAPH_HEIGHT;
  const line = positions.map((position, ply) => `${x(ply)},${y(position.winWhite)}`).join(' ');
  return {
    lastPly,
    area: `0,${EVAL_GRAPH_HEIGHT} ${line} ${x(lastPly)},${EVAL_GRAPH_HEIGHT}`,
    cursorX: x(currentPly),
    dots: flagged.map((flag) => {
      const after = flag.ply + 1;
      return {
        ply: after,
        classification: flag.classification,
        label: `${moveNumberLabel(flag.ply)} ${flag.san} ${flag.classification}`,
        left: (x(after) / EVAL_GRAPH_WIDTH) * 100,
        top: (y(positions[after]?.winWhite ?? 50) / EVAL_GRAPH_HEIGHT) * 100,
      };
    }),
  };
}
