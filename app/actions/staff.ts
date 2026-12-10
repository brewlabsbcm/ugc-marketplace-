'use server';

import { z } from 'zod';
import { headers } from 'next/headers';
import { siteOrigin } from '@/lib/siteUrl';
import { revalidatePath } from 'next/cache';
import { getSuperAdminSession } from '@/lib/admin/guard';
import { hashPassword } from '@/lib/admin/credentials';
import { STAFF_ROLES, type StaffRole } from '@/lib/permissions';
import { createStaffInviteToken, verifyStaffInviteToken } from '@/lib/admin/session';
import { ROLE_LABEL } from '@/lib/admin/roles';
import { staffInviteEmail } from '@/lib/emails/admin';
import { sendEmail } from '@/lib/email';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { ROUTES } from '@/lib/routes';
import { emailTakenAdminMessage, findEmailUse } from '@/lib/emailUse';

export interface StaffActionResult {
  ok: boolean;
  message: string;
}

const NEEDS_0064 = 'This needs migration 0064. Apply it first.';
const roleSchema = z.enum(STAFF_ROLES as unknown as [StaffRole, ...StaffRole[]]);

async function sendInvite(email: string, name: string, role: StaffRole, version: string, invitedBy: string) {
  const token = await createStaffInviteToken(email, version);
  const origin = await siteOrigin();
  const link = `${origin}${ROUTES.admin.setPassword}?token=${encodeURIComponent(token)}`;
  const mail = staffInviteEmail({ name, invitedBy, roleLabel: ROLE_LABEL[role], link });
  return sendEmail(email, mail.subject, mail.html);
}

const addSchema = z.object({
  name: z.string().trim().min(2, 'Enter their name.').max(80),
  email: z.string().trim().toLowerCase().email("That email doesn't look right."),
  role: roleSchema,
});

/** A Super Admin adds staff with a role; they get an invite link to set a password. */
export async function addStaffMember(input: z.input<typeof addSchema>): Promise<StaffActionResult> {
  const session = await getSuperAdminSession();
  if (!session) return { ok: false, message: 'Only a Super Admin can manage the team.' };
  const parsed = addSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { name, email, role } = parsed.data;
  const inUse = await findEmailUse(email);
  if (inUse) {
    return {
      ok: false,
      message: inUse.role === 'admin' ? 'That email is already on the team.' : emailTakenAdminMessage(inUse),
    };
  }

  const { error } = await createAdminClient().from('staff_accounts').insert({ name, email, role, invited_by: session.email });
  if (error) {
    if (isMissingSchema(error)) return { ok: false, message: NEEDS_0064 };
    return { ok: false, message: error.code === '23505' ? 'That email is already on the team.' : 'Could not add them.' };
  }
  const sent = await sendInvite(email, name, role, 'new', session.name);
  revalidatePath(ROUTES.admin.team);
  return {
    ok: true,
    message: sent ? `Added. ${name} has an email to set a password.` : 'Added, but the email failed. Use Resend invite.',
  };
}

/** A fresh set-password link: for an invite that expired, or a forgotten password. */
export async function resendStaffInvite(id: string): Promise<StaffActionResult> {
  const session = await getSuperAdminSession();
  if (!session) return { ok: false, message: 'Only a Super Admin can manage the team.' };
  const { data: row } = await createAdminClient()
    .from('staff_accounts')
    .select('email, name, role, active, password_set_at')
    .eq('id', id)
    .maybeSingle();
  if (!row || !row.active) return { ok: false, message: 'Reactivate them first.' };
  const sent = await sendInvite(row.email, row.name, row.role, row.password_set_at ?? 'new', session.name);
  return sent ? { ok: true, message: `Sent ${row.name} a new link.` } : { ok: false, message: 'The email failed. Try again.' };
}

const updateSchema = z.object({ role: roleSchema.optional(), active: z.boolean().optional() });

export async function updateStaffMember(id: string, change: z.input<typeof updateSchema>): Promise<StaffActionResult> {
  const session = await getSuperAdminSession();
  if (!session) return { ok: false, message: 'Only a Super Admin can manage the team.' };
  const parsed = updateSchema.safeParse(change);
  if (!parsed.success || (parsed.data.role === undefined && parsed.data.active === undefined)) {
    return { ok: false, message: 'Nothing to change.' };
  }
  const admin = createAdminClient();
  const { data: row } = await admin.from('staff_accounts').select('email').eq('id', id).maybeSingle();
  if (!row) return { ok: false, message: 'Not found.' };
  if (row.email === session.email) return { ok: false, message: 'You can’t change your own access.' };
  // A role change or removal also ends that person's open sessions.
  const { error } = await admin.from('staff_accounts').update({ ...parsed.data, session_valid_after: new Date().toISOString() }).eq('id', id);
  if (error) return { ok: false, message: 'Could not save that.' };
  revalidatePath(ROUTES.admin.team);
  return { ok: true, message: 'Saved.' };
}

const passwordSchema = z
  .object({
    token: z.string().min(10),
    password: z.string().min(12, 'Use at least 12 characters.').max(200),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "The passwords don't match.", path: ['confirm'] });

/** From the emailed link (/admin/set-password). Public: the signed link is the proof. */
export async function setStaffPassword(input: z.input<typeof passwordSchema>): Promise<StaffActionResult> {
  const limit = await checkRateLimit(`staff-password:${getClientIp(await headers())}`, 10, 900);
  if (!limit.allowed) return { ok: false, message: 'Too many attempts. Try again later.' };
  const parsed = passwordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const invite = await verifyStaffInviteToken(parsed.data.token);
  const expired: StaffActionResult = {
    ok: false,
    message: 'This link has expired or was already used. Ask a Super Admin for a new one, or use Forgot password.',
  };
  if (!invite) return expired;
  const admin = createAdminClient();
  const { data: row } = await admin
    .from('staff_accounts')
    .select('id, active, password_set_at')
    .eq('email', invite.email)
    .maybeSingle();
  if (!row || !row.active || (row.password_set_at ?? 'new') !== invite.version) return expired;

  const { error } = await admin
    .from('staff_accounts')
    // Setting a password ends every session issued before now.
    .update({ password_hash: hashPassword(parsed.data.password), password_set_at: new Date().toISOString(), session_valid_after: new Date().toISOString() })
    .eq('id', row.id);
  if (error) return { ok: false, message: 'Could not save your password. Try again.' };
  return { ok: true, message: 'Password set. You can sign in now.' };
}
