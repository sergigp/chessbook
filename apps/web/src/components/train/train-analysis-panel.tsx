import type { AnalysisBoard } from '../../hooks/use-analysis-board';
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
  return (
    <div className={styles.analysis}>
      <Button onClick={board.reset}>Back to the position</Button>
      <Button onClick={onClose}>Close analysis</Button>
    </div>
  );
}
