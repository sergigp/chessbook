import { useNavigate, useParams } from 'react-router';
import { RepertoireSettingsPanel } from '../components/repertoire/repertoire-settings-panel';
import { Button } from '../components/ui/button';
import { EmptyState } from '../components/ui/empty-state';
import { Skeleton } from '../components/ui/skeleton';
import { useRepertoireOverview } from '../queries/repertoires';
import { routes } from '../routes';
import page from './page.module.css';

/** `/openings/:id/settings`. */
export function RepertoireSettingsScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const overview = useRepertoireOverview(id);
  if (overview.isError) {
    return (
      <EmptyState
        title="Repertoire not found"
        description="It may have been deleted."
        action={<Button onClick={() => void navigate(routes.home())}>Back to home</Button>}
      />
    );
  }
  return (
    <div className={`${page.page} ${page.narrow}`}>
      <h2>Repertoire settings</h2>
      {overview.data ? <RepertoireSettingsPanel overview={overview.data} /> : <Skeleton height={190} shape="block" />}
    </div>
  );
}
