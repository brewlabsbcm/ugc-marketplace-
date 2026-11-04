'use client';

import { useEffect } from 'react';
import { reportClientError } from '@/app/actions/health';

/**
 * Shown when a page crashes. Errors that started on the server are already
 * in the health log (instrumentation.ts) and carry a digest; ones that
 * happened only in the browser are reported from here.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (error.digest) return;
    reportClientError({ message: error.message, path: window.location.pathname, stack: error.stack }).catch(() => undefined);
  }, [error]);

  return (
    <main style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', padding: '2rem 1rem', textAlign: 'center' }}>
      <div>
        <h1 style={{ fontSize: '1.5rem', marginBottom: '0.75rem' }}>Something went wrong</h1>
        <p style={{ opacity: 0.75, marginBottom: '1.5rem' }}>The team has been told. Try again, or come back in a minute.</p>
        <button
          type="button"
          onClick={reset}
          style={{ padding: '0.7rem 1.4rem', borderRadius: '999px', border: '1px solid currentColor', background: 'transparent', color: 'inherit', cursor: 'pointer' }}
        >
          Try again
        </button>
      </div>
    </main>
  );
}
