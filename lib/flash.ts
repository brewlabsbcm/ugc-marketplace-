import 'server-only';
import { cookies } from 'next/headers';

/** Read by components/shared/AppToaster.tsx on the next page, then cleared. */
export const FLASH_COOKIE = 'bcn_flash';

/**
 * A toast for the page after a redirect (logged in, logged out), where the
 * page that did it can't show one itself. Readable by the browser on
 * purpose and gone after 30 seconds; it holds only the toast's words.
 */
export async function setFlash(kind: 'success' | 'info', title: string, description?: string) {
  // Next URL-encodes cookie values itself; AppToaster decodes once.
  (await cookies()).set(FLASH_COOKIE, JSON.stringify({ kind, title, description }), {
    path: '/',
    maxAge: 30,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    httpOnly: false,
  });
}
