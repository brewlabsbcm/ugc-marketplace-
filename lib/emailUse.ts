import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isAllowedAdminEmail } from '@/lib/admin/credentials';

/**
 * One email, one role: an address used by an admin (built-in or team),
 * a brand or a creator can't be used for another role (DECISIONS.md
 * 2026-11-13). Every place that attaches an email to an account asks here
 * first: the creator application, brand sign-up, and admin creating or
 * editing brands, creators and team members.
 *
 * Supabase Auth already allows only one login per email, which kept
 * brands and creators apart. Admins aren't Supabase logins, so before this
 * an admin's email could also apply as a creator or sign up as a brand.
 */

export type EmailRole = 'admin' | 'brand' | 'creator';

export interface EmailUse {
  role: EmailRole;
  /** Who has it, for admin messages: a brand or creator name. */
  name: string | null;
}

/** The record being edited, so its own email doesn't count as taken. */
export type EmailUseExcept = { brandId?: string; creatorId?: string; staffId?: string };

const ROLE_LABEL: Record<EmailRole, string> = { admin: 'an admin', brand: 'a brand', creator: 'a creator' };

/** ilike without wildcards: `_` and `%` are ordinary characters in an email. */
const exactly = (email: string) => email.replace(/[\\%_]/g, (c) => `\\${c}`);

export async function findEmailUse(rawEmail: string, except: EmailUseExcept = {}): Promise<EmailUse | null> {
  const email = rawEmail.trim().toLowerCase();
  if (!email) return null;
  if (isAllowedAdminEmail(email)) return { role: 'admin', name: null };

  const admin = createAdminClient();
  const [staff, brand, creator] = await Promise.all([
    admin.from('staff_accounts').select('id, name').eq('email', email).limit(1).maybeSingle(),
    admin.from('brands').select('id, name').ilike('contact_email', exactly(email)).limit(1).maybeSingle(),
    admin.from('creators').select('id, full_name').ilike('email', exactly(email)).limit(1).maybeSingle(),
  ]);

  if (staff.data && staff.data.id !== except.staffId) return { role: 'admin', name: staff.data.name };
  if (brand.data && brand.data.id !== except.brandId) return { role: 'brand', name: brand.data.name };
  if (creator.data && creator.data.id !== except.creatorId) return { role: 'creator', name: creator.data.full_name };
  return null;
}

/** For the public forms (creator application, brand sign-up). Doesn't say
 *  which role has it. */
export const EMAIL_TAKEN_PUBLIC =
  'This email is already registered with BCN, so it can’t be used here. Use a different email, or log in if it’s yours.';

/** For admin screens, which can say who has it. */
export function emailTakenAdminMessage(use: EmailUse): string {
  const who = use.name ? `${use.name} (${ROLE_LABEL[use.role]})` : ROLE_LABEL[use.role];
  return `This email is already used by ${who}. One email can only have one role: use a different email.`;
}
