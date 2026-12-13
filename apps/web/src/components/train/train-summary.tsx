import { kindResultLabel } from '../../lib/train-copy';
import type { TrainSessionProgress } from '../../lib/train-session-progress';
import type { TrainSessionSummary } from '../../lib/train-session-summary';
import { Button } from '../ui/button';
import { SessionProgress } from './session-progress';
import pageStyles from '../../screens/page.module.css';
import styles from './train.module.css';

export interface TrainSummaryProps {
  readonly summary: TrainSessionSummary;
  readonly progress: TrainSessionProgress;
  readonly streak: number;
  readonly onRestart: () => void;
  readonly onExit: () => void;
}

/** The end of a session: how it went, a new session or the way back. */
export function TrainSummary({ summary, progress, streak, onRestart, onExit }: TrainSummaryProps) {
  return (
    <div className={`${pageStyles.page} ${pageStyles.narrow}`}>
      <h1 className={pageStyles.title}>
        Solved {summary.solved} of {summary.total}
      </h1>
      <SessionProgress progress={progress} />
      <p className={styles.grade}>Accuracy {summary.accuracy}%</p>
      <ul className={styles.kinds} aria-label="Results per kind">
        {summary.byKind.map((result) => (
          <li key={result.kind}>{kindResultLabel(result)}</li>
        ))}
      </ul>
      <p>Best run {summary.bestRun}</p>
      <p>Streak: {streak}</p>
      <div className={styles.summaryActions}>
        <Button variant="primary" size="lg" onClick={onRestart}>
          Train again
        </Button>
        <Button size="lg" onClick={onExit}>
          Back to Train
        </Button>
      </div>
    </div>
  );
}
