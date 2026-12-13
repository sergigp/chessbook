import { Link, useLocation } from 'react-router';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import { formatGameDate, RESULT_LABELS } from '../../lib/game-labels';
import { offBookText } from '../../lib/off-book';
import { routes } from '../../routes';
import styles from './games.module.css';

/** One row per game, each with the way to its page. */
export function GamesTable({ games }: { readonly games: readonly GameListItem[] }) {
  const { pathname, search } = useLocation();
  return (
    <div className={styles.tableScroll}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Opponent</th>
            <th scope="col">Result</th>
            <th scope="col">Opening</th>
            <th scope="col">Where it went off-book</th>
            <th scope="col">Date</th>
            <th scope="col" aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {games.map((game) => (
            <tr key={game.gameId}>
              <td>
                <strong>{game.opponent}</strong> <span className={styles.hint}>{game.opponentRating}</span>
              </td>
              <td data-result={game.result}>{RESULT_LABELS[game.result]}</td>
              <td>{game.openingName}</td>
              <td>{offBookText(game)}</td>
              <td>{formatGameDate(game.playedAt, new Date())}</td>
              <td>
                <Link className={styles.link} to={routes.game(game.gameId)} state={{ from: `${pathname}${search}` }}>
                  Review
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
