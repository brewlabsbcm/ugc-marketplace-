'use server';

import { z } from 'zod';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { ROUTES } from '@/lib/routes';
import { sendEmail } from '@/lib/email';
import { inReviewEmail, approvedEmail, rejectedEmail } from '@/lib/emails/creator';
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
 * a Postgres write path — it still has to come through this service-role
 * client. `stamp_creator_review` sets `reviewed_at`/`reviewed_by` itself
 * whenever status changes; no need to set them here.
 *
 * Emails the creator whenever this actually changes their status (not on a
 * same-status re-save). `approved` is the one that matters most: a creator
 * has no password and no session at all until this fires — the email's
 * link is their first and only way in. See DECISIONS.md 2026-09-16.
 */
export async function reviewCreator(creatorId: string, status: CreatorStatus): Promise<ReviewResult> {
  if (!(await getAdminSession())) return { ok: false, message: 'Not permitted.' };

  const parsed = reviewSchema.safeParse({ creatorId, status });
  if (!parsed.success) return { ok: false, message: 'Invalid review action.' };

  const supabase = createAdminClient();

  const { data: existing, error: fetchError } = await supabase
    .from('creators')
    .select('email, full_name, status')
    .eq('id', parsed.data.creatorId)
    .maybeSingle();

  if (fetchError || !existing) return { ok: false, message: 'Not permitted.' };

  const { data, error } = await supabase
    .from('creators')
    .update({ status: parsed.data.status })
    .eq('id', parsed.data.creatorId)
    .select('id');

  if (error) return { ok: false, message: 'Could not update this application.' };
  if (!data || data.length === 0) return { ok: false, message: 'Not permitted.' };

  // Creators imported without an email have no login to send them to.
  if (existing.status !== parsed.data.status && existing.email) {
    await notifyStatusChange(supabase, existing.email, existing.full_name, parsed.data.status);
  }

  revalidatePath(ROUTES.admin.creators);
  return { ok: true, message: 'Updated.' };
}

async function notifyStatusChange(
  supabase: AdminClient,
  email: string,
  fullName: string,
  status: CreatorStatus
): Promise<void> {
  if (status === 'in_review') {
    const { subject, html } = inReviewEmail(fullName);
    await sendEmail(email, subject, html);
    return;
  }

  if (status === 'rejected') {
    const { subject, html } = rejectedEmail(fullName);
    await sendEmail(email, subject, html);
    return;
  }

  if (status === 'approved') {
    const origin = (await headers()).get('origin') ?? '';
    const { data: link } = await supabase.auth.admin.generateLink({
      type: 'recovery',
      email,
      options: { redirectTo: `${origin}/auth/callback?next=${ROUTES.creator.createPassword}` },
    });

    const actionLink = link?.properties?.action_link;
    if (!actionLink) return;

    const { subject, html } = approvedEmail(fullName, actionLink);
    await sendEmail(email, subject, html);
  }
}

const noteSchema = z.object({
  creatorId: z.string().uuid(),
  note: z.string().trim().min(1).max(2000),
});

/**
 * Not wired into any UI yet. Left unfinished: `admin_notes.author` is a
 * not-null FK to auth.users, and admins no longer have an auth.users row
 * (see lib/admin/session.ts), so this insert will fail until that column is
 * migrated to something that can hold an admin's identity.
 */
export async function addAdminNote(creatorId: string, note: string): Promise<ReviewResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const parsed = noteSchema.safeParse({ creatorId, note });
  if (!parsed.success) return { ok: false, message: 'Write something first.' };

  const supabase = createAdminClient();
  const { error } = await supabase.from('admin_notes').insert({
    creator_id: parsed.data.creatorId,
    author: session.email,
    note: parsed.data.note,
  });

  if (error) return { ok: false, message: 'Could not save that note.' };

  revalidatePath(ROUTES.admin.creators);
  return { ok: true, message: 'Note added.' };
}
