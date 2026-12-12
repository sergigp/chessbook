import { Breadcrumb } from '../components/breadcrumb';
import { TrainOverviewPanel } from '../components/train/train-overview-panel';
import { useTrainOverview } from '../queries/train';
import { routes } from '../routes';
import styles from './page.module.css';

/** `/train`: progress of the analysis and training sessions on positions of my games. */
export function TrainScreen() {
  const overview = useTrainOverview();

  return (
    <>
      <Breadcrumb items={[{ label: 'Home', to: routes.home() }, { label: 'Train' }]} />
      <div className={`${styles.page} ${styles.narrow}`}>
        <header className={styles.header}>
          <h1 className={styles.title}>Train</h1>
        </header>
        {overview.error && <p role="alert">{overview.error.message}</p>}
        {overview.data && <TrainOverviewPanel overview={overview.data} onStart={() => undefined} starting={false} />}
      </div>
    </>
  );
}
