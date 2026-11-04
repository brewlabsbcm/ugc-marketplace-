import { z } from 'zod';

/**
 * Links people type in (brand references, creators' sample work and video
 * links, BCN's agreement and tracking links) are only ever http(s). zod's
 * url() accepts any scheme, including javascript: and data:, which run code
 * when clicked (security audit H-2).
 */
export function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value.trim());
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

/** A form field for a full http(s) link. */
export function httpUrl(message: string) {
  return z.string().trim().refine(isHttpUrl, message);
}

/**
 * The href to render for a stored link: the link itself when it's http(s)
 * or a path on this site, otherwise undefined (an <a> without href does
 * nothing). Use it on every link that came from user input.
 */
export function safeHref(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (/^\/(?![/\\])/.test(trimmed)) return trimmed;
  return isHttpUrl(trimmed) ? trimmed : undefined;
}
