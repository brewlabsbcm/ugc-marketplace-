'use server';

import { z } from 'zod';
import { passwordLink } from '@/lib/auth/passwordLink';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { can } from '@/lib/permissions';
import { getAdminSession } from '@/lib/admin/guard';
import { ROUTES } from '@/lib/routes';
import { sendEmail } from '@/lib/email';
import { approvedEmail, applicationRejectedEmail } from '@/lib/emails/creator';
import { setLoginBlocked } from '@/lib/loginBlock';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { ADMIN_SESSION_ENDED } from '@/lib/auth/messages';
import type { CreatorStatus } from '@/lib/types';

type AdminClient = ReturnType<typeof createAdminClient>;

export interface ReviewResult {
  ok: boolean;
  message: string;
}

const reviewSchema = z.object({
  creatorId: z.string().uuid(),
  status: z.enum(['in_review', 'approved', 'rejected']),
});

/**
 * BCN moves an application through the pipeline. The service-role client
 * bypasses RLS, so the admin session check below is the primary permission
 * check. `guard_creator_review_fields()` (migration 0004) still refuses this
 * write from anything that isn't `auth.role() = 'service_role'` or an
 * `is_admin()` session, so a compromised session cookie alone doesn't grant
 * a Postgres write path, it still has to come through this service-role
 * client. `stamp_creator_review` sets `reviewed_at`/`reviewed_by` itself
 * whenever status changes; no need to set them here.
 *
 * Emails the creator only when they're approved (not on a same-status
 * re-save): a creator has no password and no session at all until this
 * fires, and the email's link is their first and only way in. See
 * DECISIONS.md 2026-09-16. A rejected applicant is told once (docs/BCN_PROTOTYPE_PROMPT.md);
 * "In review" sends nothing.
 */
export async function reviewCreator(creatorId: string, status: CreatorStatus): Promise<ReviewResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  if (!can(session.role, 'creators.approve')) return { ok: false, message: 'Only Super Admins and Executors can approve creators.' };

  const parsed = reviewSchema.safeParse({ creatorId, status });
  if (!parsed.success) return { ok: false, message: 'That isn’t a status a creator can be moved to.' };

  const supabase = createAdminClient();

  const { data: existing, error: fetchError } = await supabase
    .from('creators')
    .select('email, full_name, status, auth_user_id, password_set_at')
    .eq('id', parsed.data.creatorId)
    .maybeSingle();

  if (fetchError) return { ok: false, message: 'We couldn’t load this creator. Refresh the page and try again.' };
  if (!existing) return { ok: false, message: 'This creator no longer exists. Refresh the list.' };

  const { data, error } = await supabase
    .from('creators')
    .update({ status: parsed.data.status, ...(parsed.data.status === 'approved' ? { left_at: null } : {}) })
    .eq('id', parsed.data.creatorId)
    .select('id');

  if (error && isMissingSchema(error)) {
    // Before migration 0053 there is no left_at to clear.
    const retry = await supabase.from('creators').update({ status: parsed.data.status }).eq('id', parsed.data.creatorId);
    if (retry.error) return { ok: false, message: 'We couldn’t update this creator. Nothing changed; try again.' };
  } else if (error || !data || data.length === 0) {
    return { ok: false, message: 'We couldn’t update this creator. Nothing changed; try again.' };
  }

  // A rejected creator loses their login; approving again gives it back.
  // Applicants in review have no password, so their login stays as it is.
  if (parsed.data.status === 'rejected') await setLoginBlocked(supabase, existing.auth_user_id, true);
  if (parsed.data.status === 'approved' && existing.status === 'rejected') await setLoginBlocked(supabase, existing.auth_user_id, false);

  const label = STATUS_DONE[parsed.data.status];
  // Creators imported without an email have no login to send them to. One
  // who set a password before (rejoining) logs in as before.
  if (existing.status !== parsed.data.status && parsed.data.status === 'approved' && existing.email && !existing.password_set_at) {
    const sent = await sendApprovedEmail(supabase, existing.email, existing.full_name);
    revalidatePath(ROUTES.admin.creators);
    return sent
      ? { ok: true, message: `${label} We emailed ${existing.full_name} a link to set their password.` }
      : { ok: true, message: `${label} The set-up email didn’t send; use “Invite” on their page to send it again.` };
  }

  // An applicant who is not taken is told once. Someone already on the roster being removed is not an application.
  if (parsed.data.status === 'rejected' && (existing.status === 'applied' || existing.status === 'in_review') && existing.email) {
    const mail = applicationRejectedEmail(existing.full_name);
    await sendEmail(existing.email, mail.subject, mail.html);
  }

  revalidatePath(ROUTES.admin.creators);
  return { ok: true, message: label };
}

const STATUS_DONE: Record<'in_review' | 'approved' | 'rejected', string> = {
  in_review: 'Moved to in review.',
  approved: 'Approved.',
  rejected: 'Rejected. Their login is turned off.',
};

async function sendApprovedEmail(supabase: AdminClient, email: string, fullName: string): Promise<boolean> {
  const actionLink = await passwordLink(supabase, email, ROUTES.creator.createPassword);
  if (!actionLink) return false;

  const { subject, html } = approvedEmail(fullName, actionLink);
  return sendEmail(email, subject, html);
}
