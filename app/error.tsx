'use client';

import { useEffect } from 'react';
import Button from '@/components/shared/Button';
import ErrorState from '@/components/shared/ErrorState';
import PublicFrame from '@/components/shared/PublicFrame';
import { reportClientError } from '@/app/actions/health';
import { ROUTES } from '@/lib/routes';

/**
 * A public page that crashed. Errors that started on the server are
 * already in System health (instrumentation.ts) and carry a digest, shown
 * as a reference; ones that happened only in the browser are reported here.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (error.digest) return;
    reportClientError({ message: error.message, path: window.location.pathname, stack: error.stack }).catch(() => undefined);
  }, [error]);

  return (
    <PublicFrame>
      <ErrorState
        title="This page didn’t load."
        reference={error.digest}
        actions={
          <>
            <Button onClick={reset}>Try again</Button>
            <Button href={ROUTES.home} variant="secondary">
              Go to the home page
            </Button>
          </>
        }
      >
        <p>Something went wrong on our side and the team has been told. Nothing you sent was lost.</p>
      </ErrorState>
    </PublicFrame>
  );
}
