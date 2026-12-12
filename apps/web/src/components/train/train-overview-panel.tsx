import { Link } from 'react-router';
import type { TrainOverview } from '@chessbook/domain/train/train-overview';
import { analysisProgress } from '../../lib/train-copy';
import { plural } from '../../lib/plural';
import { routes } from '../../routes';
import { Button } from '../ui/button';
import { EmptyState } from '../ui/empty-state';
import styles from './train.module.css';

export interface TrainOverviewPanelProps {
  readonly overview: TrainOverview;
  readonly onStart: () => void;
  readonly starting: boolean;
}

/** How far the analysis of my games is, what is ready to train and the start button. */
export function TrainOverviewPanel({ overview, onStart, starting }: TrainOverviewPanelProps) {
  if (overview.totalGames === 0) {
    return (
      <EmptyState
        title="No games to train on yet"
        description="Sync your games to train on positions from them."
        action={<Link to={routes.games()}>Go to My games</Link>}
      />
    );
  }
  return (
    <div className={styles.overview}>
      <p>{analysisProgress(overview)}</p>
      <p className={styles.ready}>{plural(overview.duePuzzles, 'position')} ready</p>
      <p className={styles.streak}>Streak: {overview.streak}</p>
      <Button variant="primary" size="lg" onClick={onStart} loading={starting} disabled={overview.duePuzzles === 0}>
        Start training
      </Button>
    </div>
  );
}
