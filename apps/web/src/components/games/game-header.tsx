import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import { gameHeaderLine } from '../../lib/game-header';
import { gameSiteName } from '../../lib/game-labels';
import styles from './games.module.css';

/** The opening, how the game went, and the game on its site. */
export function GameHeader({ game }: { readonly game: GameListItem }) {
  const site = gameSiteName(game.source);
  return (
    <header className={styles.reviewHead}>
      <h2 className={styles.title}>{game.openingName ?? `vs ${game.opponent}`}</h2>
      <p className={styles.hint}>
        <span>{gameHeaderLine(game, new Date())}</span>{' '}
        <a className={styles.link} href={game.url} target="_blank" rel="noreferrer" aria-label={`Open on ${site}`}>
          {site} ↗
        </a>
      </p>
    </header>
  );
}
