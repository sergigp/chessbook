import { Breadcrumb } from '../components/breadcrumb';
import { TrainOverviewPanel } from '../components/train/train-overview-panel';
import { TrainSessionView } from '../components/train/train-session-view';
import { useSettings } from '../queries/settings';
import { useStartTrainSession, useTrainOverview } from '../queries/train';
import { routes } from '../routes';
import styles from './page.module.css';

/** `/train`: progress of the analysis and training sessions on positions of my games. */
export function TrainScreen() {
  const overview = useTrainOverview();
  const session = useStartTrainSession();
  const { settings } = useSettings();
  const breadcrumb = <Breadcrumb items={[{ label: 'Home', to: routes.home() }, { label: 'Train' }]} />;

  if (session.data) {
    return (
      <>
        {breadcrumb}
        <TrainSessionView
          key={session.submittedAt}
          session={session.data}
          animation={settings.animation}
          onRestart={() => session.mutate()}
        />
      </>
    );
  }
  return (
    <>
      {breadcrumb}
      <div className={`${styles.page} ${styles.narrow}`}>
        <header className={styles.header}>
          <h1 className={styles.title}>Train</h1>
        </header>
        {overview.error && <p role="alert">{overview.error.message}</p>}
        {session.error && <p role="alert">{session.error.message}</p>}
        {overview.data && (
          <TrainOverviewPanel overview={overview.data} onStart={() => session.mutate()} starting={session.isPending} />
        )}
      </div>
    </>
  );
}
