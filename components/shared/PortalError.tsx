'use client';

import { useEffect, useState } from 'react';
import Button from './Button';
import ErrorState from './ErrorState';
import { reportClientError } from '@/app/actions/health';

/**
 * A portal page that failed to load, shown inside the portal's frame so the
 * menu still works. Says whether the connection is the problem, offers to
 * try again, and gives the reference the team can look up.
 */
export default function PortalError({
  error,
  reset,
  home,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  home: { href: string; label: string };
}) {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    setOffline(typeof navigator !== 'undefined' && !navigator.onLine);
    if (error.digest) return;
    reportClientError({ message: error.message, path: window.location.pathname, stack: error.stack }).catch(() => undefined);
  }, [error]);

  if (offline) {
    return (
      <ErrorState
        kind="offline"
        title="You’re offline."
        actions={<Button onClick={reset}>Try again</Button>}
      >
        <p>Check your connection, then try again. Nothing you saved before this was lost.</p>
      </ErrorState>
    );
  }

  return (
    <ErrorState
      title="This page didn’t load."
      reference={error.digest}
      actions={
        <>
          <Button onClick={reset}>Try again</Button>
          <Button href={home.href} variant="secondary">
            {home.label}
          </Button>
        </>
      }
    >
      <p>Something went wrong on our side and the team has been told. Anything you saved before this is safe.</p>
    </ErrorState>
  );
}
