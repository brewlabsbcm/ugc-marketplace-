import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { createStaffInviteToken } from '@/lib/admin/session';
import { staffResetEmail } from '@/lib/emails/admin';
import { sendEmail } from '@/lib/email';
import { siteOrigin } from '@/lib/siteUrl';
import { ROUTES } from '@/lib/routes';

/**
 * Forgot password for staff. If the email belongs to an active staff
 * member, mails a one-time set-password link; returns whether it was staff.
 * The caller always gives the same reply either way. The link carries the
 * time the current password was set, so it stops working once used
 * (app/actions/staff.ts setStaffPassword), and setting a new password ends
 * every open session of that person.
 */
export async function sendStaffPasswordReset(email: string): Promise<{ wasStaff: boolean; sent: boolean }> {
  const { data: row } = await createAdminClient()
    .from('staff_accounts')
    .select('email, name, active, password_set_at')
    .eq('email', email)
    .maybeSingle();
  if (!row || !row.active) return { wasStaff: false, sent: false };
  const token = await createStaffInviteToken(row.email, row.password_set_at ?? 'new');
  const link = `${await siteOrigin()}${ROUTES.admin.setPassword}?token=${encodeURIComponent(token)}`;
  const mail = staffResetEmail({ name: row.name, link });
  const sent = await sendEmail(row.email, mail.subject, mail.html).catch(() => false);
  return { wasStaff: true, sent };
}
