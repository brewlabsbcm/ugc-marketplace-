import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { hasAcceptedCurrentAgreement } from '@/lib/data/agreement';
import { ROUTES } from '@/lib/routes';
import type { Brand, Creator } from '@/lib/types';

/**
 * Who is signed in to the brand or creator portal, read once per request.
 *
 * The session is verified locally against the project's signing key
 * (getClaims), with no network call; middleware has already refreshed it.
 * React's cache() means a page, its shell and its loaders share one read
 * instead of each asking again.
 */

export const getAuthUserId = cache(async (): Promise<string | null> => {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getClaims().catch((e: unknown) => ({ data: null, error: e as Error }));
  const sub = data?.claims?.sub;
  if (typeof sub === 'string') return sub;
  // No error means simply no session.
  if (!error) return null;

  // The local check failed (the signing key couldn't be fetched, say):
  // ask the auth server instead. Only a clear "not signed in" answer
  // counts as signed out. Anything else is a fault on our side, and
  // throwing shows "try again" instead of logging the person out.
  const { data: fallback, error: fallbackError } = await supabase.auth.getUser().catch((e: unknown) => ({
    data: { user: null },
    error: e as { status?: number; name?: string },
  }));
  if (fallback.user) return fallback.user.id;
  const status = (fallbackError as { status?: number } | null)?.status;
  const name = (fallbackError as { name?: string } | null)?.name;
  if (name === 'AuthSessionMissingError' || (status !== undefined && status >= 400 && status < 500)) return null;
  throw new Error('We couldn’t check your login just now.');
});

export const getCurrentCreator = cache(async (): Promise<Creator | null> => {
  const userId = await getAuthUserId();
  if (!userId) return null;
  const { data, error } = await createClient().from('creators').select('*').eq('auth_user_id', userId).maybeSingle();
  if (error) throw error;
  return data;
});

export const getCurrentBrand = cache(async (): Promise<Brand | null> => {
  const userId = await getAuthUserId();
  if (!userId) return null;
  const { data, error } = await createClient().from('brands').select('*').eq('auth_user_id', userId).maybeSingle();
  if (error) throw error;
  return data;
});

const hasAgreement = cache((creatorId: string) => hasAcceptedCurrentAgreement(creatorId));

/** Creator statuses that have lost portal access (rejected, or left). */
export function creatorHasLeft(creator: Pick<Creator, 'status'>): boolean {
  return creator.status === 'rejected';
}

/**
 * The signed-in creator for a portal page, or a redirect to the step they
 * still owe: a password, then the creator agreement. `approved` (the
 * default) also requires an approved creator; anyone else goes to the
 * waiting screen.
 */
export async function requireCreator(options: { approved?: boolean; agreement?: boolean; password?: boolean } = {}): Promise<Creator> {
  const { approved = true, agreement = true, password = true } = options;
  const creator = await getCurrentCreator();
  if (!creator) redirect(await missingAccountTarget());
  if (creatorHasLeft(creator)) redirect(`${ROUTES.signOut}?reason=left`);
  if (password && !creator.password_set_at) redirect(ROUTES.creator.createPassword);
  if (agreement && !(await hasAgreement(creator.id))) redirect(ROUTES.creator.agreement);
  if (approved && creator.status !== 'approved') redirect(ROUTES.creator.waiting);
  return creator;
}

/** No account behind this page: an ended session goes to /login, a login
 *  with no creator or brand behind it is signed out first. */
async function missingAccountTarget(): Promise<string> {
  return (await getAuthUserId()) ? `${ROUTES.signOut}?reason=no_account` : `${ROUTES.login}?reason=session_expired`;
}

/** The signed-in, active brand for a portal page. */
export async function requireBrand(): Promise<Brand> {
  const brand = await getCurrentBrand();
  if (!brand) redirect(await missingAccountTarget());
  if (brand.status !== 'active') redirect(`${ROUTES.signOut}?reason=inactive`);
  return brand;
}

/** For server actions: the creator, only if approved. Every creator write
 *  goes through this, so a creator who was rejected or left can't change
 *  anything even with a session still open. */
export async function getApprovedCreator(): Promise<Creator | null> {
  const creator = await getCurrentCreator();
  return creator && creator.status === 'approved' ? creator : null;
}

/** For server actions: the brand, only if active. */
export async function getActiveBrand(): Promise<Brand | null> {
  const brand = await getCurrentBrand();
  return brand && brand.status === 'active' ? brand : null;
}
