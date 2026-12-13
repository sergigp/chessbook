import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { PositionScore } from '@chessbook/domain/games/position-score';
import { EVAL_GRAPH_HEIGHT, EVAL_GRAPH_WIDTH, evalGraphShape } from '../../lib/eval-graph';
import styles from './eval-graph.module.css';

export interface EvalGraphProps {
  /** one per position: before each move, then the final one */
  readonly positions: readonly PositionScore[];
  /** my flagged moves: a dot on the position after each */
  readonly flagged: readonly FlaggedMove[];
  /** ply on the board (0 = start) */
  readonly currentPly: number;
  readonly onSelectPly: (ply: number) => void;
}

/**
 * White's winning chances over the game (White's area below the line), with a dot on each of my flagged moves.
 * The graph is a "Move" slider: clicking it or using the arrow keys shows that ply; each dot is a button.
 */
export function EvalGraph({ positions, flagged, currentPly, onSelectPly }: EvalGraphProps) {
  const shape = evalGraphShape(positions, flagged, currentPly);
  return (
    <div className={styles.root}>
      <svg
        className={styles.graph}
        viewBox={`0 0 ${EVAL_GRAPH_WIDTH} ${EVAL_GRAPH_HEIGHT}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="Winning chances over the game"
      >
        <rect className={styles.black} x={0} y={0} width={EVAL_GRAPH_WIDTH} height={EVAL_GRAPH_HEIGHT} />
        <polygon className={styles.white} points={shape.area} />
        <line
          className={styles.middle}
          x1={0}
          x2={EVAL_GRAPH_WIDTH}
          y1={EVAL_GRAPH_HEIGHT / 2}
          y2={EVAL_GRAPH_HEIGHT / 2}
        />
        <line className={styles.cursor} x1={shape.cursorX} x2={shape.cursorX} y1={0} y2={EVAL_GRAPH_HEIGHT} />
      </svg>
      <input
        className={styles.seek}
        type="range"
        aria-label="Move"
        min={0}
        max={shape.lastPly}
        step={1}
        value={currentPly}
        onChange={(event) => onSelectPly(Number(event.target.value))}
      />
      {shape.dots.map((dot) => (
        <button
          key={dot.ply}
          type="button"
          className={styles.dot}
          data-classification={dot.classification}
          style={{ left: `${dot.left}%`, top: `${dot.top}%` }}
          aria-label={dot.label}
          onClick={() => onSelectPly(dot.ply)}
        />
      ))}
    </div>
  );
}
