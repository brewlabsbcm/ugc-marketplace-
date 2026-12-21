/**
 * The Content-Security-Policy, built for each request by middleware.ts.
 *
 * Scripts: only those carrying this request's nonce (Next.js adds it to its
 * own scripts when it reads the policy from the request), the two theme
 * scripts by hash, and whatever those load ('strict-dynamic', which is how
 * the Turnstile script gets in). No 'unsafe-inline', so a script injected
 * into a page does not run. The host list after the nonce is only for
 * browsers too old to understand 'strict-dynamic'.
 *
 * A nonce has to be new on every response, so every page renders per
 * request (app/layout.tsx calls connection()).
 *
 * Pure apart from makeNonce and sha256Source, so it's unit tested
 * (csp.test.ts).
 */

export type CspOptions = {
  nonce: string;
  /** Inline scripts allowed by content, as 'sha256-…' sources without quotes. */
  scriptHashes: string[];
  supabaseOrigin: string;
  /** `next dev`: fast refresh needs eval and a websocket. */
  dev: boolean;
  /** A Vercel preview deployment: allow Vercel's comment toolbar. */
  preview: boolean;
  /** Served over https (on Vercel): load nothing over plain http. */
  https: boolean;
  /** Where browsers send a report when the policy blocks something. */
  reportUri: string;
};

/** The name used for the report endpoint in the Reporting-Endpoints header. */
export const CSP_REPORT_GROUP = 'csp';

export function buildCsp(o: CspOptions): string {
  const supabase = o.supabaseOrigin ? [o.supabaseOrigin] : [];
  const supabaseSocket = o.supabaseOrigin ? [o.supabaseOrigin.replace(/^http/, 'ws')] : [];
  const vercelLive = o.preview ? ['https://vercel.live'] : [];

  const directives: [string, ...string[]][] = [
    ['default-src', "'self'"],
    [
      'script-src',
      `'nonce-${o.nonce}'`,
      "'strict-dynamic'",
      ...o.scriptHashes.map((h) => `'${h}'`),
      "'self'",
      'https://challenges.cloudflare.com',
      ...vercelLive,
      ...(o.dev ? ["'unsafe-eval'"] : []),
    ],
    // Inline style attributes (React, motion) need this; it lets no script run.
    ['style-src', "'self'", "'unsafe-inline'"],
    ['img-src', "'self'", 'data:', 'blob:', ...(o.preview ? ['https://vercel.live', 'https://vercel.com'] : [])],
    // Creators' sample work plays in place (CreatorPreview.tsx, VideoInPlace.tsx):
    // a link to a video file can be on any https host, so this stays open.
    ['media-src', "'self'", 'blob:', 'https:'],
    // Agreement PDFs shown in place (FilePreview): our own route, which
    // redirects to Supabase Storage, and a picked file before it's uploaded;
    // scripts shown in place (DocPreview); the hosts lib/sampleLinks.ts embeds.
    [
      'frame-src',
      "'self'",
      'blob:',
      ...supabase,
      'https://www.youtube-nocookie.com',
      'https://www.instagram.com',
      'https://drive.google.com',
      'https://docs.google.com',
      'https://player.vimeo.com',
      'https://challenges.cloudflare.com',
      ...vercelLive,
    ],
    ['font-src', "'self'", 'data:'],
    ['connect-src', "'self'", ...supabase, ...supabaseSocket, ...vercelLive, ...(o.dev ? ['ws:'] : [])],
    ['object-src', "'none'"],
    ['frame-ancestors', "'none'"],
    ['base-uri', "'self'"],
    ['form-action', "'self'"],
    ...(o.https ? ([['upgrade-insecure-requests']] as [string][]) : []),
    ['report-uri', o.reportUri],
    ['report-to', CSP_REPORT_GROUP],
  ];
  return directives.map((d) => d.join(' ')).join('; ');
}

/** 128 random bits, base64. */
export function makeNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

/** The CSP hash source for an inline script's exact text: `sha256-…`. */
export async function sha256Source(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return `sha256-${btoa(String.fromCharCode(...digest))}`;
}

export type CspViolation = { directive: string; blocked: string; page: string };

/** Keeps a reported address to its origin and path: query strings can carry tokens. */
function bare(raw: unknown): string {
  if (typeof raw !== 'string' || !raw) return '';
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:' ? `${url.origin}${url.pathname}` : url.protocol;
  } catch {
    // 'inline', 'eval' and the like.
    return raw.slice(0, 40);
  }
}

/**
 * The useful part of a browser's CSP report, in either format: the old
 * `report-uri` body ({ "csp-report": {…} }) or the Reporting API's list
 * ([{ type: "csp-violation", body: {…} }]). At most ten per request.
 */
export function summariseCspReport(json: unknown): CspViolation[] {
  const bodies: Record<string, unknown>[] = [];
  if (Array.isArray(json)) {
    for (const r of json) {
      if (r && typeof r === 'object' && (r as { type?: unknown }).type === 'csp-violation') {
        const body = (r as { body?: unknown }).body;
        if (body && typeof body === 'object') bodies.push(body as Record<string, unknown>);
      }
    }
  } else if (json && typeof json === 'object') {
    const body = (json as Record<string, unknown>)['csp-report'];
    if (body && typeof body === 'object') bodies.push(body as Record<string, unknown>);
  }
  return bodies.slice(0, 10).map((b) => ({
    directive: String(b['effective-directive'] ?? b.effectiveDirective ?? b['violated-directive'] ?? '').slice(0, 60),
    blocked: bare(b['blocked-uri'] ?? b.blockedURL),
    page: bare(b['document-uri'] ?? b.documentURL),
  }));
}
