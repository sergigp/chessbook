import { Button } from '../ui/button';
import pageStyles from '../../screens/page.module.css';

export interface TrainSummaryProps {
  readonly solved: number;
  readonly total: number;
  readonly streak: number;
  readonly onRestart: () => void;
}

/** The end of a session: how many positions were solved and a new session. */
export function TrainSummary({ solved, total, streak, onRestart }: TrainSummaryProps) {
  return (
    <div className={`${pageStyles.page} ${pageStyles.narrow}`}>
      <h1 className={pageStyles.title}>
        Solved {solved} of {total}
      </h1>
      <p>Streak: {streak}</p>
      <div>
        <Button variant="primary" size="lg" onClick={onRestart}>
          Train again
        </Button>
      </div>
    </div>
  );
}
