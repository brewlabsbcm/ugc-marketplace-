import Button from '@/components/shared/Button';
import ErrorState from '@/components/shared/ErrorState';
import { ROUTES } from '@/lib/routes';

/** A record that doesn't exist (or isn't yours), inside the portal frame. */
export default function CreatorNotFound() {
  return (
    <ErrorState
      kind="not-found"
      eyebrow="404"
      title="We couldn’t find that."
      actions={<Button href={ROUTES.creator.dashboard}>Go to your home page</Button>}
    >
      <p>It may have been removed, or the link is out of date.</p>
    </ErrorState>
  );
}
