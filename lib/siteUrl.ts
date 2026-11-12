import 'server-only';
import { headers } from 'next/headers';

/**
 * The site's own address, for links in emails (password set-up and reset,
 * staff invites). Audit L-1: these were built from the request's Origin
 * header. Now: `NEXT_PUBLIC_SITE_URL` when it's set (set it once the
 * domain is live), else Vercel's own production or preview address, and
 * only on a local machine the request's origin.
 */
export async function siteOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (process.env.VERCEL_ENV === 'production' && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return (await headers()).get('origin') ?? 'http://localhost:3000';
}

/** The site's address without a request to look at (email templates):
 *  NEXT_PUBLIC_SITE_URL, else Vercel's production or preview address, else
 *  localhost. */
export function configuredSiteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (process.env.VERCEL_ENV === 'production' && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return 'http://localhost:3000';
}

