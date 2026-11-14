import Button from '@/components/shared/Button';
import ErrorState from '@/components/shared/ErrorState';
import PublicFrame from '@/components/shared/PublicFrame';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Page not found · blackcoffee network' };

export default function NotFound() {
  return (
    <PublicFrame>
      <ErrorState
        kind="not-found"
        eyebrow="404"
        title="This page doesn’t exist."
        actions={
          <>
            <Button href={ROUTES.home}>Go to the home page</Button>
            <Button href={ROUTES.login} variant="secondary">
              Log in
            </Button>
          </>
        }
      >
        <p>
          The link may be old, or the address has a typo. If you followed a link from an email, log in and find it from your
          home page.
        </p>
      </ErrorState>
    </PublicFrame>
  );
}
