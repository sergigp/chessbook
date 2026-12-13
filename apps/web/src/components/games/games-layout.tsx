import { NavLink, Outlet } from 'react-router';
import { useSyncGamesWithToast } from '../../hooks/use-sync-games-with-toast';
import { connectedAccounts } from '../../lib/game-labels';
import { plural } from '../../lib/plural';
import { useGames } from '../../queries/games';
import { useSettings } from '../../queries/settings';
import { useTrainOverview } from '../../queries/train';
import { routes } from '../../routes';
import { SyncGamesButton } from './sync-games-button';
import styles from './games.module.css';

/** The My games header (accounts, game count, Sync now) with the Games and Train tabs. */
export function GamesLayout() {
  const { settings, loaded } = useSettings();
  const games = useGames();
  const ready = useTrainOverview().data?.duePuzzles ?? 0;
  const sync = useSyncGamesWithToast();
  const accounts = connectedAccounts(settings);
  const count = games.data ? [plural(games.data.length, 'game')] : [];
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>My games</h1>
          {loaded && (
            <p className={styles.hint}>
              {[accounts.length ? accounts.join(', ') : 'No accounts connected', ...count].join(' · ')}
            </p>
          )}
        </div>
        {accounts.length > 0 && <SyncGamesButton pending={sync.isPending} onSync={sync.run} />}
      </header>
      <nav className={styles.tabs} aria-label="My games sections">
        <NavLink to={routes.games()} className={styles.tab} end>
          Games
        </NavLink>
        <NavLink to={routes.train()} className={styles.tab}>
          Train
          {ready > 0 && <span className={styles.count}>{ready}</span>}
        </NavLink>
      </nav>
      <Outlet />
    </div>
  );
}
