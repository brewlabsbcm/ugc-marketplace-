'use client';

import { useEffect } from 'react';
import { reportClientError } from '@/app/actions/health';

/**
 * The last resort, when even the root layout fails. It replaces the whole
 * document, so the site's stylesheets aren't loaded: these few inline
 * styles are the one place raw values are allowed.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (error.digest) return;
    reportClientError({ message: error.message, path: window.location.pathname, stack: error.stack }).catch(() => undefined);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: '#0b0b0b',
          color: '#f4f4f0',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <main style={{ maxWidth: 480, padding: 24, textAlign: 'center' }}>
          <p style={{ color: '#96968f', fontSize: 14, margin: 0 }}>blackcoffee network</p>
          <h1 style={{ fontFamily: 'Georgia, serif', fontWeight: 400, fontSize: 32, margin: '12px 0' }}>The site didn’t load.</h1>
          <p style={{ color: '#bdbdb6', lineHeight: 1.6 }}>
            Something went wrong on our side and the team has been told. Nothing you sent was lost.
          </p>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 20, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={reset}
              style={{ minHeight: 44, padding: '0 20px', borderRadius: 999, border: 0, background: '#f2802e', color: '#000', fontWeight: 600, cursor: 'pointer' }}
            >
              Try again
            </button>
            <a
              href="/"
              style={{
                minHeight: 44,
                display: 'inline-flex',
                alignItems: 'center',
                padding: '0 20px',
                borderRadius: 999,
                border: '1px solid rgba(244,244,240,.26)',
                color: 'inherit',
                textDecoration: 'none',
              }}
            >
              Go to the home page
            </a>
          </div>
          {error.digest && <p style={{ color: '#96968f', fontSize: 12, marginTop: 20 }}>Reference {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}
