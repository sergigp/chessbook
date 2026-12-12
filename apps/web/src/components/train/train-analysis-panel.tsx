import { Uci } from '@chessbook/domain/chess/uci';
import type { AnalysisBoard } from '../../hooks/use-analysis-board';
import { formatEngineLine } from '../../lib/engine-line';
import { formatScore } from '../../lib/engine-score';
import { Button } from '../ui/button';
import styles from './train.module.css';

export interface TrainAnalysisPanelProps {
  readonly board: AnalysisBoard;
  /** plies played before the training position */
  readonly startPly: number;
  readonly onClose: () => void;
}

/** The engine's lines of the analysis board and its controls. */
export function TrainAnalysisPanel({ board, startPly, onClose }: TrainAnalysisPanelProps) {
  const { engine, epd, line } = board;
  return (
    <div className={styles.analysis}>
      {!engine.available && <p>The engine can't run in this browser</p>}
      {engine.lines && (
        <ul className={styles.lines} aria-label="Engine lines">
          {engine.lines.map((engineLine, rank) => (
            // lines of two depths can share a first move while the engine deepens
            <li key={rank}>
              <button
                type="button"
                className={styles.line}
                onClick={() => board.play(engineLine.pv.map((uci) => Uci.parse(uci)))}
              >
                <strong>{formatScore(engineLine)}</strong> {formatEngineLine(epd, engineLine.pv, startPly + line.ply)}
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button onClick={board.reset}>Back to the position</Button>
      <Button onClick={onClose}>Close analysis</Button>
    </div>
  );
}
