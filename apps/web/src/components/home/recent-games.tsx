import { Link } from 'react-router';
import { formatGameDate, RESULT_LABELS } from '../../lib/game-labels';
import { offBookText } from '../../lib/off-book';
import { useGames } from '../../queries/games';
import { routes } from '../../routes';
import { Skeleton } from '../ui/skeleton';
import styles from './home.module.css';

const RECENT = 4;

/** The latest synced games, each with where it left the book. */
export function RecentGames() {
  const games = useGames();
  const recent = games.data?.toSorted((a, b) => b.playedAt.localeCompare(a.playedAt)).slice(0, RECENT);
  return (
    <section aria-label="Recent games">
      <header className={styles.sectionHeader}>
        <h2>Recent games</h2>
        <Link to={routes.games()}>All games</Link>
      </header>
      {games.isError ? (
        <p className={styles.muted}>Could not load your games.</p>
      ) : !recent ? (
        <Skeleton height={56} shape="block" />
      ) : recent.length === 0 ? (
        <p className={styles.muted}>
          No games synced yet. <Link to={routes.games()}>Sync your games</Link>
        </p>
      ) : (
        <div className={styles.list}>
          {recent.map((game) => (
            <Link key={game.gameId} to={routes.game(game.gameId)} className={styles.game}>
              <span>
                <strong>{game.opponent}</strong> <span className={styles.muted}>{game.opponentRating}</span>
              </span>
              <span data-result={game.result}>{RESULT_LABELS[game.result]}</span>
              <span className={styles.muted}>{offBookText(game)}</span>
              <span className={styles.muted}>{formatGameDate(game.playedAt, new Date())}</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
