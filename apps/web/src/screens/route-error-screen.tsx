import { useRouteError } from 'react-router';
import { BackHomeButton } from '../components/back-home-button';
import { EmptyState } from '../components/ui/empty-state';

/** `errorElement`: an error thrown while rendering a screen. */
export function RouteErrorScreen() {
  const error = useRouteError();
  return (
    <>
      <EmptyState
        title="Something went wrong"
        description={error instanceof Error ? error.message : 'This page could not be shown.'}
        action={<BackHomeButton />}
      />
    </>
  );
}
