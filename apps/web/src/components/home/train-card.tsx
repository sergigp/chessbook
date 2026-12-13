import { Link } from 'react-router';
import { countGames } from '../../lib/game-filter';
import { plural } from '../../lib/plural';
import { useGames } from '../../queries/games';
import { useSettings } from '../../queries/settings';
import { useTrainOverview } from '../../queries/train';
import { routes } from '../../routes';
import { Skeleton } from '../ui/skeleton';
import styles from './home.module.css';

/** What my games offer to train on. */
export function TrainCard() {
  const { settings, loaded } = useSettings();
  const connected = Boolean(settings.lichessUsername ?? settings.chesscomUsername);
  return (
    <section className={styles.card} aria-label="Train from my games">
      <h2 className={styles.eyebrow}>Train from my games</h2>
      {!loaded ? (
        <Skeleton height={120} shape="block" />
      ) : connected ? (
        <Positions />
      ) : (
        <>
          <p className={styles.muted}>Connect a Chess.com or Lichess account to train from your games.</p>
          <Link className={styles.secondary} to={routes.settings()}>
            Connect an account
          </Link>
        </>
      )}
    </section>
  );
}

function Positions() {
  const train = useTrainOverview();
  const games = useGames();
  const counts = countGames(games.data ?? []);
  return (
    <>
      {train.data ? (
        <>
          <p className={styles.figure}>
            {train.data.duePuzzles} <span>{train.data.duePuzzles === 1 ? 'position' : 'positions'}</span>
          </p>
          <p className={styles.muted}>
            Moments from your last {plural(train.data.analysedGames, 'game')} where a better move existed.
          </p>
        </>
      ) : train.isError ? (
        <p className={styles.muted}>Could not load the positions.</p>
      ) : (
        <Skeleton height={60} shape="block" />
      )}
      {games.data && (
        <dl className={styles.facts}>
          <div>
            <dt>Left the repertoire early</dt>
            <dd>
              <Link to={routes.games({ kind: 'mistake' })}>{plural(counts.mistake, 'game')}</Link>
            </dd>
          </div>
          <div>
            <dt>Opponent moves with no answer</dt>
            <dd>
              <Link to={routes.games({ kind: 'gap' })}>{plural(counts.gap, 'gap')}</Link>
            </dd>
          </div>
          <div>
            <dt>Training streak</dt>
            <dd>{train.data?.streak ?? 0}</dd>
          </div>
        </dl>
      )}
      <Link className={styles.primary} to={routes.train()}>
        Start training
      </Link>
    </>
  );
}
