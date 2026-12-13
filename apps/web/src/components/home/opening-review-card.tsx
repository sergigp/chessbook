import { Link } from 'react-router';
import type { PracticeOverview } from '@chessbook/domain/practice/practice-overview';
import type { RepertoireSummary } from '@chessbook/domain/repertoire/repertoire-summary';
import { openingReview } from '../../lib/opening-review';
import { plural } from '../../lib/plural';
import { routes } from '../../routes';
import { ProgressBar } from '../ui/progress-bar';
import { Skeleton } from '../ui/skeleton';
import styles from './home.module.css';

export interface OpeningReviewCardProps {
  /** White first */
  readonly repertoires: readonly RepertoireSummary[] | undefined;
  readonly overview: PracticeOverview | undefined;
  readonly loading: boolean;
}

/** The moves due today, or what to do when there are none. */
export function OpeningReviewCard({ repertoires, overview, loading }: OpeningReviewCardProps) {
  return (
    <section className={styles.card} aria-label="Opening review">
      <h2 className={styles.eyebrow}>Opening review</h2>
      {loading || !repertoires ? (
        <Skeleton height={120} shape="block" />
      ) : (
        <Review repertoires={repertoires} overview={overview} />
      )}
    </section>
  );
}

function Review({
  repertoires,
  overview,
}: {
  readonly repertoires: readonly RepertoireSummary[];
  readonly overview: PracticeOverview | undefined;
}) {
  const review = openingReview(repertoires, overview, new Date());
  switch (review.kind) {
    case 'due': {
      const done = overview?.practicedToday ?? 0;
      const goal = overview?.dailyGoal ?? 10;
      return (
        <>
          <p className={styles.figure}>
            {review.due} <span>{review.due === 1 ? 'move due' : 'moves due'}</span>
          </p>
          <p className={styles.muted}>Play each saved move from memory before it fades.</p>
          <dl className={styles.facts}>
            <div>
              <dt>White openings</dt>
              <dd>{review.white}</dd>
            </div>
            <div>
              <dt>Black openings</dt>
              <dd>{review.black}</dd>
            </div>
          </dl>
          <ProgressBar value={done / goal} label="Daily goal" valueLabel={`${done} / ${goal}`} tone="success" />
          <Link className={styles.primary} to={routes.openingsPractice()}>
            Review {plural(review.due, 'move')}
          </Link>
        </>
      );
    }
    case 'caught-up':
      return (
        <>
          <p className={styles.headline}>All caught up</p>
          <p className={styles.muted}>
            {review.nextDue ? `Next review due ${review.nextDue}.` : 'Nothing is due right now.'}
          </p>
          <Link className={styles.secondary} to={routes.openingsPractice({ all: true })}>
            Practice anyway
          </Link>
        </>
      );
    case 'empty': {
      const first = repertoires[0];
      return (
        <>
          <p className={styles.headline}>Build your first lines</p>
          <p className={styles.muted}>Add moves to a repertoire and they will show up here for practice.</p>
          <Link className={styles.primary} to={first ? routes.build(first.id) : routes.openings()}>
            Start building
          </Link>
        </>
      );
    }
    default: {
      const never: never = review;
      return never;
    }
  }
}
