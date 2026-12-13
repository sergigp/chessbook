import { NavLink, Outlet, useLocation, useParams } from 'react-router';
import { z } from 'zod';
import { sortRepertoires } from '../../lib/repertoire-list';
import { useRepertoires } from '../../queries/repertoires';
import { routes } from '../../routes';
import { RepertoireSwitcher } from './repertoire-switcher';
import styles from './openings.module.css';

const Section = z.enum(['overview', 'build', 'practice', 'tree', 'settings', 'import']).catch('overview');

/** The header of every `/openings/:id` page: repertoire switcher and section tabs. */
export function OpeningsLayout() {
  const { id = '' } = useParams();
  const { pathname } = useLocation();
  const repertoires = sortRepertoires(useRepertoires().data ?? []);
  const due = repertoires.find((repertoire) => repertoire.id === id)?.dueCount ?? 0;
  const section = Section.parse(pathname.split('/')[3]);
  return (
    <div className={styles.layout}>
      <header className={styles.header}>
        <div className={styles.top}>
          <h1 className={styles.title}>Openings</h1>
          <RepertoireSwitcher repertoires={repertoires} current={id} section={section} />
        </div>
        <nav className={styles.tabs} aria-label="Openings sections">
          <NavLink to={routes.repertoire(id)} className={styles.tab} end>
            Overview
          </NavLink>
          <NavLink to={routes.build(id)} className={styles.tab}>
            Build
          </NavLink>
          <NavLink to={routes.practice(id)} className={styles.tab}>
            Practice
            {due > 0 && (
              <span className={styles.count} aria-label={`${due} due`}>
                {due}
              </span>
            )}
          </NavLink>
          <NavLink to={routes.tree(id)} className={styles.tab}>
            Tree
          </NavLink>
        </nav>
      </header>
      {/* a new repertoire starts its screen afresh */}
      <div className={styles.body} key={id}>
        <Outlet />
      </div>
    </div>
  );
}
