import { useState } from 'react';
import type { GameCoach } from '@chessbook/domain/games/game-coach';
import { coachPreview } from '../../lib/coach-markdown';
import { coachSummaryView } from '../../lib/coach-view';
import { Button } from '../ui/button';
import { CoachMarkdown } from './coach-markdown';
import type { CoachMoves } from './coach-move-text';
import styles from './games.module.css';

/** The coach's summary of the game, collapsed until asked for more, or where it is. */
export function CoachSummary({
  coach,
  onRetry,
  retrying,
  moves,
}: {
  readonly coach: GameCoach;
  readonly onRetry: () => void;
  readonly retrying: boolean;
  readonly moves: CoachMoves;
}) {
  const view = coachSummaryView(coach);
  const [expanded, setExpanded] = useState(false);
  const truncated = view.text !== undefined && coachPreview(view.text).truncated;
  return (
    <div className={styles.coach}>
      {view.text && (
        <CoachMarkdown
          className={expanded ? styles.markdown : `${styles.markdown} ${styles.collapsed}`}
          text={view.text}
          preview={!expanded}
          moves={moves}
        />
      )}
      {truncated && (
        <Button size="sm" variant="ghost" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show less' : 'Show more'}
        </Button>
      )}
      {view.writing && <p className={styles.hint}>Writing the summary…</p>}
      {view.error && <p className={styles.hint}>{view.error}</p>}
      {view.unavailable && <p className={styles.hint}>{view.unavailable}</p>}
      {view.action && (
        <Button size="sm" variant="ghost" loading={retrying} onClick={onRetry}>
          {view.action}
        </Button>
      )}
    </div>
  );
}
