import { Link, NavLink } from 'react-router';
import { usePracticeOverview } from '../queries/practice';
import { routes } from '../routes';
import { Icon, type IconName } from './ui/icon';
import styles from './sidebar.module.css';

/** The logo and the four sections; a strip above the screen on narrow windows. */
export function Sidebar() {
  const due = usePracticeOverview().data?.dueCount ?? 0;
  return (
    <div className={styles.sidebar}>
      <Link to={routes.home()} className={styles.logo} aria-label="Chessbook home">
        <span className={styles.mark} aria-hidden>
          ♞
        </span>
        chessbook
      </Link>
      <nav className={styles.nav} aria-label="Main">
        <Section to={routes.home()} icon="home" label="Home" />
        <Section to={routes.openings()} icon="book" label="Openings" due={due} />
        <Section to={routes.games()} icon="games" label="My games" />
        <span className={styles.spacer} />
        <Section to={routes.settings()} icon="settings" label="Settings" />
      </nav>
    </div>
  );
}

function Section({ to, icon, label, due = 0 }: { to: string; icon: IconName; label: string; due?: number }) {
  return (
    <NavLink to={to} end={to === routes.home()} className={styles.link}>
      <Icon name={icon} />
      <span className={styles.label}>{label}</span>
      {due > 0 && (
        <span className={styles.due} aria-label={`${due} due`}>
          {due > 99 ? '99+' : due}
        </span>
      )}
    </NavLink>
  );
}
