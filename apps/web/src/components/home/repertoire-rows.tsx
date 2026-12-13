import { Link } from 'react-router';
import type { RepertoireSummary } from '@chessbook/domain/repertoire/repertoire-summary';
import { formatPercent } from '../../lib/percent';
import { plural } from '../../lib/plural';
import { routes } from '../../routes';
import { ProgressBar } from '../ui/progress-bar';
import { SideIcon } from '../ui/side-icon';
import { Skeleton } from '../ui/skeleton';
import styles from './home.module.css';

/** One compact row per repertoire; `undefined` while loading. */
export function RepertoireRows({ repertoires }: { readonly repertoires: readonly RepertoireSummary[] | undefined }) {
  return (
    <section aria-label="Repertoires">
      <header className={styles.sectionHeader}>
        <h2>Repertoires</h2>
        <Link to={routes.openings()}>All openings</Link>
      </header>
      <div className={styles.list}>
        {repertoires
          ? repertoires.map((repertoire) => <Row key={repertoire.id} repertoire={repertoire} />)
          : [0, 1].map((index) => <Skeleton key={index} height={56} shape="block" />)}
      </div>
    </section>
  );
}

function Row({ repertoire }: { readonly repertoire: RepertoireSummary }) {
  const started = repertoire.savedCount > 0;
  const coverage = !started
    ? '0%'
    : repertoire.coverage === undefined
      ? 'Calculating…'
      : formatPercent(repertoire.coverage);
  return (
    <Link to={routes.repertoire(repertoire.id)} className={styles.repertoire}>
      <span className={styles.name}>
        <SideIcon side={repertoire.side} size={28} />
        <span>
          <strong>{repertoire.name}</strong>
          <span className={styles.muted}>{started ? plural(repertoire.savedCount, 'move') : 'Not started'}</span>
        </span>
      </span>
      <span>
        <span className={styles.muted}>Coverage {coverage}</span>
        <ProgressBar value={started ? (repertoire.coverage ?? 0) : 0} hideValue size="sm" />
      </span>
      <span>
        <span className={styles.muted}>Mastered {formatPercent(repertoire.mastery)}</span>
        <ProgressBar value={repertoire.mastery} hideValue size="sm" tone="success" />
      </span>
      <span className={styles.due}>{repertoire.dueCount > 0 && `${repertoire.dueCount} due`}</span>
    </Link>
  );
}
