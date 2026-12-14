import { useState } from 'react';
import type { GameCoach } from '@chessbook/domain/games/game-coach';
import { coachBlocks, coachPreview } from '../../lib/coach-markdown';
import { coachSummaryView } from '../../lib/coach-view';
import { Button } from '../ui/button';
import { CoachMarkdown } from './coach-markdown';
import type { CoachMoves } from './coach-move-text';
import styles from './games.module.css';

export interface CoachSummaryProps {
  readonly coach: GameCoach;
  readonly onRetry: () => void;
  readonly retrying: boolean;
  readonly moves: CoachMoves;
  /** shows as one line, expanding on click */
  readonly compact: boolean;
}

/** The coach's summary of the game, collapsed until read in full, or where it is. */
export function CoachSummary({ coach, onRetry, retrying, moves, compact }: CoachSummaryProps) {
  const view = coachSummaryView(coach);
  const [expanded, setExpanded] = useState(false);
  const [opened, setOpened] = useState(false);
  if (!compact && opened) setOpened(false);
  if (compact && !opened) {
    const start = firstLine(view.text);
    return (
      <button
        type="button"
        className={styles.summaryLine}
        aria-label={`Coach summary ${start}`.trim()}
        onClick={() => setOpened(true)}
      >
        <strong>Coach summary</strong> {start}
      </button>
    );
  }
  const truncated = view.text !== undefined && coachPreview(view.text).truncated;
  return (
    <section className={styles.coach}>
      <h3 className={styles.sectionTitle}>Coach summary</h3>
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
          {expanded ? 'Show less' : 'Read full summary'}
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
    </section>
  );
}

/** The summary's first words as plain text. */
function firstLine(text: string | undefined): string {
  const block = text === undefined ? undefined : coachBlocks(text)[0];
  if (!block) return '';
  const spans = block.kind === 'list' ? (block.items[0] ?? []) : block.spans;
  return spans.map((span) => span.text).join('');
}
