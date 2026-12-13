import type { GameCoach } from '@chessbook/domain/games/game-coach';
import { coachSummaryView } from '../../lib/coach-view';
import { Button } from '../ui/button';
import { CoachMarkdown } from './coach-markdown';
import styles from './games.module.css';

/** The coach's summary of the game, or where it is. */
export function CoachSummary({
  coach,
  onRegenerate,
  regenerating,
}: {
  readonly coach: GameCoach;
  readonly onRegenerate: () => void;
  readonly regenerating: boolean;
}) {
  const view = coachSummaryView(coach);
  return (
    <div className={styles.coach}>
      {view.text && <CoachMarkdown className={styles.markdown} text={view.text} />}
      {view.writing && <p className={styles.hint}>Writing the summary…</p>}
      {view.error && <p className={styles.hint}>{view.error}</p>}
      {view.unavailable && <p className={styles.hint}>{view.unavailable}</p>}
      {view.action && (
        <Button size="sm" variant="ghost" loading={regenerating} onClick={onRegenerate}>
          {view.action}
        </Button>
      )}
    </div>
  );
}
