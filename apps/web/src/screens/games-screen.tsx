import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ConnectAccountsNotice } from '../components/games/connect-accounts-notice';
import { GamesTable } from '../components/games/games-table';
import { Button } from '../components/ui/button';
import { EmptyState } from '../components/ui/empty-state';
import { Skeleton } from '../components/ui/skeleton';
import { useSyncGamesWithToast } from '../hooks/use-sync-games-with-toast';
import { countGames, filterGames, parseGameFilter, type GameFilter } from '../lib/game-filter';
import { connectedAccounts } from '../lib/game-labels';
import { useGames } from '../queries/games';
import { useSettings } from '../queries/settings';
import { routes } from '../routes';
import styles from '../components/games/games.module.css';

const PAGE = 20;

/** `/games?filter=&side=`: every synced game, filtered by where it left the repertoire. */
export function GamesScreen() {
  const { settings, loaded } = useSettings();
  const games = useGames();
  const sync = useSyncGamesWithToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const filter = parseGameFilter(params);
  const filterKey = `${filter.kind ?? ''}|${filter.side ?? ''}`;
  const [paging, setPaging] = useState({ key: filterKey, shown: PAGE });
  const shown = paging.key === filterKey ? paging.shown : PAGE;

  if (loaded && connectedAccounts(settings).length === 0) return <ConnectAccountsNotice />;
  if (games.isError) return <EmptyState title="Could not load your games" description={games.error.message} />;
  if (!games.data) return <Skeleton height={240} shape="block" />;
  if (games.data.length === 0) {
    return (
      <EmptyState
        title="No games synced yet"
        description="Sync to check your recent games against your repertoires."
        action={
          <Button variant="primary" loading={sync.isPending} onClick={sync.run}>
            Sync now
          </Button>
        }
      />
    );
  }

  const counts = countGames(games.data);
  const matching = filterGames(games.data, filter);
  const show = (next: GameFilter) => void navigate(routes.games(next), { replace: true });
  const kinds = [
    { kind: undefined, label: `All ${counts.all}` },
    { kind: 'mistake', label: `Left repertoire ${counts.mistake}` },
    { kind: 'gap', label: `Hit a gap ${counts.gap}` },
  ] as const;
  return (
    <>
      <div className={styles.filters}>
        {kinds.map(({ kind, label }) => (
          <button
            key={label}
            type="button"
            className={styles.chip}
            aria-pressed={filter.kind === kind}
            onClick={() => show({ kind, side: filter.side })}
          >
            {label}
          </button>
        ))}
        {(['white', 'black'] as const).map((side) => (
          <button
            key={side}
            type="button"
            className={styles.chip}
            aria-pressed={filter.side === side}
            onClick={() => show({ kind: filter.kind, side: filter.side === side ? undefined : side })}
          >
            {side === 'white' ? 'White' : 'Black'}
          </button>
        ))}
        {counts.mistake > 0 && (
          <Link className={styles.fixes} to={routes.openingsPractice({ all: true })}>
            Review the {counts.mistake === 1 ? '1 fix' : `${counts.mistake} fixes`}
          </Link>
        )}
      </div>
      {matching.length === 0 ? (
        <p className={styles.hint}>No games match these filters.</p>
      ) : (
        <>
          <GamesTable games={matching.slice(0, shown)} usernames={settings} />
          <div className={styles.more}>
            <span className={styles.hint}>
              Showing {Math.min(shown, matching.length)} of {matching.length}
            </span>
            {shown < matching.length && (
              <Button size="sm" onClick={() => setPaging({ key: filterKey, shown: shown + PAGE })}>
                Show more
              </Button>
            )}
          </div>
        </>
      )}
    </>
  );
}
