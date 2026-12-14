import { Link } from 'react-router';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import { gameHeaderLine } from '../../lib/game-header';
import { gameSiteName } from '../../lib/game-labels';
import styles from './games.module.css';

/** The opening, how the game went, and the ways out of the page. */
export function GameHeader({ game, backTo }: { readonly game: GameListItem; readonly backTo: string }) {
  const site = gameSiteName(game.source);
  return (
    <header className={styles.reviewHead}>
      <h2 className={styles.title}>{game.openingName ?? `vs ${game.opponent}`}</h2>
      <p className={styles.hint}>{gameHeaderLine(game, new Date())}</p>
      <p className={styles.reviewLinks}>
        <a className={styles.link} href={game.url} target="_blank" rel="noreferrer" aria-label={`Open on ${site}`}>
          {site} ↗
        </a>
        <Link className={styles.link} to={backTo}>
          My games
        </Link>
      </p>
    </header>
  );
}
