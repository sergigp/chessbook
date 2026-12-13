import { useState } from 'react';
import { Navigate } from 'react-router';
import { AddRepertoireDialog } from '../components/openings/add-repertoire-dialog';
import { Button } from '../components/ui/button';
import { EmptyState } from '../components/ui/empty-state';
import { Skeleton } from '../components/ui/skeleton';
import { sortRepertoires } from '../lib/repertoire-list';
import { useRepertoires } from '../queries/repertoires';
import { routes } from '../routes';
import page from './page.module.css';

/** `/openings`: the first repertoire, or the way to add one. */
export function OpeningsLandingScreen() {
  const repertoires = useRepertoires();
  const [adding, setAdding] = useState(false);
  if (repertoires.isError)
    return <EmptyState title="Could not load your repertoires" description={repertoires.error.message} />;
  if (!repertoires.data) {
    return (
      <div className={page.page}>
        <Skeleton height={200} shape="block" />
      </div>
    );
  }
  const first = sortRepertoires(repertoires.data)[0];
  if (first) return <Navigate replace to={routes.repertoire(first.id)} />;
  return (
    <>
      <EmptyState
        title="No repertoires yet"
        description="Add one for White or Black and start building it."
        action={
          <Button variant="primary" onClick={() => setAdding(true)}>
            Add a repertoire
          </Button>
        }
      />
      <AddRepertoireDialog open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
