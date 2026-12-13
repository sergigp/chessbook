import { Navigate } from 'react-router';
import { OpeningReviewCard } from '../components/home/opening-review-card';
import { RecentGames } from '../components/home/recent-games';
import { RepertoireRows } from '../components/home/repertoire-rows';
import { TrainCard } from '../components/home/train-card';
import { todayLine } from '../lib/today-line';
import { usePracticeOverview } from '../queries/practice';
import { useRepertoires } from '../queries/repertoires';
import { useSettings } from '../queries/settings';
import { routes } from '../routes';
import styles from '../components/home/home.module.css';
import page from './page.module.css';

/** `/`: today's opening review and training, repertoires, recent games. Sends first-time users to onboarding. */
export function HomeScreen() {
  const { settings, loaded } = useSettings();
  const repertoires = useRepertoires();
  const practice = usePracticeOverview();

  if (loaded && !settings.onboarded) return <Navigate to={routes.onboarding()} replace />;

  const whiteFirst = repertoires.data?.toSorted((a, b) => b.side.localeCompare(a.side));
  return (
    <div className={page.page}>
      <header>
        <h1 className={page.title}>Today</h1>
        <p className={page.subtitle}>{todayLine(practice.data)}</p>
      </header>
      <div className={styles.cards}>
        <OpeningReviewCard repertoires={whiteFirst} overview={practice.data} loading={practice.isLoading} />
        <TrainCard />
      </div>
      <RepertoireRows repertoires={whiteFirst} />
      <RecentGames />
    </div>
  );
}
