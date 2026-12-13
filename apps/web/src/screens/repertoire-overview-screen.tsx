import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { RepertoireOverview } from '@chessbook/domain/repertoire/repertoire-overview';
import { AutofillDialog } from '../components/repertoire/autofill-dialog';
import { Button } from '../components/ui/button';
import { EmptyState } from '../components/ui/empty-state';
import { ProgressBar } from '../components/ui/progress-bar';
import { Skeleton } from '../components/ui/skeleton';
import { lineDepthNote } from '../lib/line-depth-note';
import { formatSanLine } from '../lib/move-notation';
import { formatIncidence, formatPercent } from '../lib/percent';
import { useRepertoireGaps, useRepertoireOverview } from '../queries/repertoires';
import { routes } from '../routes';
import styles from './repertoire-overview-screen.module.css';

const TOP_GAPS = 8;

const STATS = [
  { key: 'effectiveness', name: 'Effectiveness', hint: 'How often your moves win at your level' },
  { key: 'soundness', name: 'Soundness', hint: 'How close your moves are to the engine’s best' },
  { key: 'learnability', name: 'Learnability', hint: 'How natural and popular your moves are' },
] as const;

/** `/openings/:id`: coverage, mastery, saved moves, biggest gaps and repertoire quality. */
export function RepertoireOverviewScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const overview = useRepertoireOverview(id);
  if (overview.isError) {
    return (
      <EmptyState
        title="Repertoire not found"
        description="It may have been deleted."
        action={<Button onClick={() => void navigate(routes.home())}>Back to home</Button>}
      />
    );
  }
  if (!overview.data) {
    return (
      <div className={styles.page}>
        <Skeleton height={190} shape="block" />
      </div>
    );
  }
  return (
    <div className={styles.page}>
      <Tiles id={id} overview={overview.data} />
      <div className={styles.columns}>
        <Gaps id={id} updating={overview.data.updating} />
        <Quality id={id} overview={overview.data} />
      </div>
    </div>
  );
}

function Tiles({ id, overview }: { readonly id: string; readonly overview: RepertoireOverview }) {
  const { coverage, savedCount, dueCount } = overview;
  return (
    <div className={styles.tiles}>
      <Tile
        title="Coverage"
        value={overview.updating || coverage === undefined ? 'Updating…' : formatPercent(coverage)}
      >
        <ProgressBar value={coverage ?? 0} hideValue label="Coverage" />
        <p className={styles.note}>
          Positions you reach in at least 1 in {Math.round(1 / overview.threshold)} games
          {lineDepthNote(overview.lineDepth)}.
        </p>
        <Link className={styles.action} to={routes.build(id, overview.biggestGap?.line ?? [])}>
          {savedCount === 0 ? 'Start building' : 'Continue building'}
        </Link>
      </Tile>
      <Tile title="Mastered" value={formatPercent(overview.mastery)}>
        <ProgressBar value={overview.mastery} hideValue label="Mastery" tone="success" />
        <p className={styles.note}>How well you remember your moves, weighted by how often you meet them.</p>
        {savedCount === 0 ? (
          <p className={styles.note}>Save some moves first.</p>
        ) : (
          <Link className={styles.action} to={routes.practice(id, dueCount > 0 ? {} : { all: true })}>
            {dueCount > 0 ? `Practice ${dueCount} due` : 'Practice all'}
          </Link>
        )}
      </Tile>
      <Tile title="Saved moves" value={String(savedCount)}>
        <p className={styles.note}>Disabled moves and notes are kept but not practised.</p>
        <Link className={styles.link} to={routes.tree(id)}>
          Open the tree
        </Link>
      </Tile>
    </div>
  );
}

function Tile({ title, value, children }: { title: string; value: string; children: ReactNode }) {
  return (
    <section className={styles.tile} aria-label={title}>
      <span className={styles.note}>{title}</span>
      <span className={styles.value}>{value}</span>
      {children}
    </section>
  );
}

function Gaps({ id, updating }: { readonly id: string; readonly updating: boolean }) {
  const [autofillOpen, setAutofillOpen] = useState(false);
  const gaps = useRepertoireGaps(id, TOP_GAPS, updating);
  return (
    <section aria-label="Biggest gaps">
      <header className={styles.sectionHeader}>
        <h2 className={styles.heading}>Biggest gaps</h2>
        {gaps.data && gaps.data.length > 0 && (
          <Button size="sm" onClick={() => setAutofillOpen(true)}>
            Autofill all gaps
          </Button>
        )}
      </header>
      {gaps.isLoading ? (
        <Skeleton />
      ) : gaps.isError ? (
        <p className={styles.note}>Could not load the gaps: {gaps.error.message}</p>
      ) : gaps.data && gaps.data.length > 0 ? (
        <ul className={styles.gaps} aria-label="Biggest gaps">
          {gaps.data.map((gap) => (
            <li key={gap.epd} className={styles.gap}>
              <span className={styles.gapName}>
                <strong>{formatSanLine(gap.sanLine)}</strong>
                <span className={styles.note}>{gap.openingName}</span>
              </span>
              <span className={styles.note}>{formatIncidence(gap.incidence)}</span>
              <Link className={styles.link} to={routes.build(id, gap.line)}>
                Fill
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.note}>{updating ? 'Looking for gaps…' : 'No gaps at this coverage depth.'}</p>
      )}
      <AutofillDialog open={autofillOpen} onClose={() => setAutofillOpen(false)} repertoireId={id} />
    </section>
  );
}

function Quality({ id, overview }: { readonly id: string; readonly overview: RepertoireOverview }) {
  const stats = overview.updating ? undefined : overview.stats;
  return (
    <section aria-label="Repertoire quality">
      <header className={styles.sectionHeader}>
        <h2 className={styles.heading}>Repertoire quality</h2>
      </header>
      <div className={styles.quality}>
        {stats ? (
          STATS.map((stat) => (
            <div key={stat.key} className={styles.stat}>
              <div className={styles.statHead}>
                <strong>{stat.name}</strong>
                <span>{Math.round(stats[stat.key])}</span>
              </div>
              <ProgressBar value={stats[stat.key] / 100} hideValue size="sm" />
              <span className={styles.note}>{stat.hint}</span>
            </div>
          ))
        ) : (
          <p className={styles.note}>
            {overview.updating ? 'Calculating…' : 'Stats appear once your repertoire has some moves.'}
          </p>
        )}
        <div className={styles.links}>
          <Link className={styles.link} to={routes.importInto(id)}>
            Import a PGN or Lichess study
          </Link>
          <Link className={styles.link} to={routes.repertoireSettings(id)}>
            Repertoire settings
          </Link>
        </div>
      </div>
    </section>
  );
}
