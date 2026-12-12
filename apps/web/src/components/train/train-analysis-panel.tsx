import type { AnalysisBoard } from '../../hooks/use-analysis-board';

export interface TrainAnalysisPanelProps {
  readonly board: AnalysisBoard;
  /** plies played before the training position */
  readonly startPly: number;
  readonly onClose: () => void;
}

/** The engine's lines of the analysis board and its controls. */
export function TrainAnalysisPanel({ board, startPly, onClose }: TrainAnalysisPanelProps) {
  return null;
}
