import { ROUTES } from '@/lib/routes';

/**
 * `next` must be a same-origin relative path, never used as-is. `new
 * URL(absoluteUrl, base)` ignores `base` when the first argument is
 * already absolute, so an unvalidated `next` is an open redirect: a
 * `?next=https://evil.example` (or the protocol-relative `//evil.example`,
 * which browsers also treat as absolute) rides on this app's own domain
 * trust straight off it. Anything that doesn't start with exactly one `/`
 * falls back to the same default the caller would've gotten anyway.
 */
export function safeNext(rawNext: string | null): string {
  // A backslash or control character can turn `/\evil.example` into
  // another site once the browser normalises it (audit M-5), so the path
  // is resolved here and must stay on this site's own origin.
  if (!rawNext || !rawNext.startsWith('/') || /[\\\u0000-\u001f]/.test(rawNext)) return ROUTES.creator.dashboard;
  try {
    const base = 'https://same-origin.invalid';
    const url = new URL(rawNext, base);
    if (url.origin !== base) return ROUTES.creator.dashboard;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return ROUTES.creator.dashboard;
  }
}
