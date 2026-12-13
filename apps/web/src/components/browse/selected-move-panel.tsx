import { Link } from 'react-router';
import type { TreeMoveSummary } from '../../lib/tree-move-summary';
import { Button } from '../ui/button';
import styles from '../../screens/tree-screen.module.css';

/** What the selected move of the tree is, and what to do from it. */
export function SelectedMovePanel({
  summary,
  practiceTo,
  buildTo,
  onTrim,
}: {
  readonly summary: TreeMoveSummary;
  readonly practiceTo: string;
  readonly buildTo: string;
  readonly onTrim: () => void;
}) {
  return (
    <section className={styles.selection} aria-label="Selected move">
      <h3 className={styles.selectionLabel}>{summary.heading}</h3>
      {summary.replies && <p className={styles.hint}>{summary.replies}</p>}
      <div className={styles.actions}>
        {summary.canPractise && (
          <Link className={styles.primary} to={practiceTo}>
            Practice line
          </Link>
        )}
        <Link className={styles.builderLink} to={buildTo}>
          Build from here
        </Link>
        <Button variant="danger" size="sm" onClick={onTrim}>
          Trim branch…
        </Button>
      </div>
    </section>
  );
}
