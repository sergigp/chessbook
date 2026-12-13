import { useEffect } from 'react';
import { Outlet } from 'react-router';
import { useTrainAnalysis } from '../hooks/use-train-analysis';
import { applyTheme } from '../adapters/document-theme';
import { setSoundEnabled } from '../adapters/sounds';
import { useSettings } from '../queries/settings';
import { Sidebar } from './sidebar';
import styles from './app-layout.module.css';

/** App shell: the sidebar beside the routed screen, which fills the rest of the viewport. */
export function AppLayout() {
  const { settings } = useSettings();

  useTrainAnalysis();

  useEffect(() => setSoundEnabled(settings.sound), [settings.sound]);
  useEffect(() => applyTheme(settings.theme), [settings.theme]);

  return (
    <div className={styles.shell}>
      <Sidebar />
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
