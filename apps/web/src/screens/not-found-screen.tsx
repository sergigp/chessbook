import { BackHomeButton } from '../components/back-home-button';
import { EmptyState } from '../components/ui/empty-state';

/** Any URL the route table does not know. */
export function NotFoundScreen() {
  return (
    <>
      <EmptyState
        title="Page not found"
        description="This address does not match any page."
        action={<BackHomeButton />}
      />
    </>
  );
}
