import { GamesHeader } from '../components/games/games-header';
import { TrainOverviewPanel } from '../components/train/train-overview-panel';
import { TrainSessionView } from '../components/train/train-session-view';
import { useSettings } from '../queries/settings';
import { useStartTrainSession, useTrainOverview } from '../queries/train';
import games from '../components/games/games.module.css';
import styles from './page.module.css';

/**
 * `/games/train`: under the My games header, progress of the analysis and the start of a session; the session itself
 * takes the whole screen.
 */
export function TrainScreen() {
  const overview = useTrainOverview();
  const session = useStartTrainSession();
  const { settings } = useSettings();

  if (session.data) {
    return (
      <TrainSessionView
        key={session.submittedAt}
        session={session.data}
        animation={settings.animation}
        onRestart={() => session.mutate()}
        onExit={session.reset}
      />
    );
  }
  return (
    <div className={games.page}>
      <GamesHeader />
      <div className={`${styles.page} ${styles.narrow}`}>
        {overview.error && <p role="alert">{overview.error.message}</p>}
        {session.error && <p role="alert">{session.error.message}</p>}
        {overview.data && (
          <TrainOverviewPanel overview={overview.data} onStart={() => session.mutate()} starting={session.isPending} />
        )}
      </div>
    </div>
  );
}
