import { useState } from 'react';
import { Link } from 'react-router';
import type { RepertoireSummary } from '@chessbook/domain/repertoire/repertoire-summary';
import { switchRepertoireTarget, type OpeningsSection } from '../../lib/openings-section';
import { Icon } from '../ui/icon';
import { AddRepertoireDialog } from './add-repertoire-dialog';
import styles from './openings.module.css';

/** One link per repertoire, keeping the section, and the "+" that adds one. */
export function RepertoireSwitcher({
  repertoires,
  current,
  section,
}: {
  readonly repertoires: readonly RepertoireSummary[];
  readonly current: string;
  readonly section: OpeningsSection;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <div className={styles.switcher}>
      <nav aria-label="Repertoires">
        {repertoires.map((repertoire) => (
          <Link
            key={repertoire.id}
            to={switchRepertoireTarget(section, repertoire.id)}
            className={styles.repertoire}
            aria-current={repertoire.id === current ? 'page' : undefined}
          >
            {repertoire.name}
          </Link>
        ))}
      </nav>
      <button type="button" className={styles.add} aria-label="Add a repertoire" onClick={() => setAdding(true)}>
        <Icon name="plus" size={16} />
      </button>
      <AddRepertoireDialog open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
