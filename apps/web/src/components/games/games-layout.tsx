import { Outlet } from 'react-router';
import { GamesHeader } from './games-header';
import styles from './games.module.css';

/** The My games page: its header above the current tab. */
export function GamesLayout() {
  return (
    <div className={styles.page}>
      <GamesHeader />
      <Outlet />
    </div>
  );
}
