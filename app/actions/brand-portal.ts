'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { sendEmail } from '@/lib/email';
import { brandBriefSubmittedEmail, adminBriefSubmittedNotifyEmail } from '@/lib/emails/brief';
import { ADMIN_EMAILS } from '@/lib/admin/credentials';
import { briefDetailsSchema } from '@/lib/schemas/brief';
import { ROUTES } from '@/lib/routes';

export interface BrandPortalResult {
  ok: boolean;
  message: string;
}

// submitDecision (brand accept/reject per creator) was removed — brands no
// longer approve shortlisted creators at all. Admin's own shortlist action
// (replaceShortlist, app/actions/brief.ts) inserts every creator already
// `decision: 'accepted'`; the only remaining way to change it is admin's
// manual override (adminSetDecision, same file).

const briefEditSchema = z.object({
  title: z.string().trim().min(2, 'Title is required.').max(120),
  message: z.string().trim().max(4000),
});

export type BrandBriefEditInput = z.infer<typeof briefEditSchema>;

/**
 * A brand's edit surface for its own brief — title and message only, the
 * same "basic details" admin's BriefForm exposes, deliberately not the
 * whole form: no creatorIds here, so there's no way for a brand to touch
 * the shortlist through this action. Runs under the brand's own session —
 * migration 0020's RLS policy is the real boundary on which brief this can
 * reach, and its guard trigger
 * (guard_brief_brand_edit) blocks every column but title/message even on a
 * brief this brand does own, so a crafted request past this schema still
 * can't touch brand_id/shared_at/created_by/created_at.
 */
export async function updateBriefAsBrand(briefId: string, input: BrandBriefEditInput): Promise<BrandPortalResult> {
  const parsed = briefEditSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: 'Not signed in.' };

  const { data, error } = await supabase
    .from('briefs')
    .update({ title: parsed.data.title, message: parsed.data.message })
    .eq('id', briefId)
    .select('id');

  if (error) return { ok: false, message: 'Could not save those changes.' };
  if (!data || data.length === 0) return { ok: false, message: 'Not permitted.' };

  revalidatePath(ROUTES.brand.dashboard);
  return { ok: true, message: 'Saved.' };
}

const brandBriefCreateSchema = z
  .object({
    title: z.string().trim().min(2, 'Title is required.').max(120),
    message: z.string().trim().max(4000),
  })
  .merge(briefDetailsSchema);

export type BrandBriefCreateInput = z.infer<typeof brandBriefCreateSchema>;

/**
 * A brand requesting a new brief of its own, rather than receiving one from
 * admin. Inserted under the brand's own session — RLS ("brand submits own
 * brief for review", migration 0026) is what actually forces
 * origin='brand'/review_status='pending'/open_for_applications=false/
 * shared_at=null on the row, not this schema; a crafted request past this
 * action still can't insert an already-approved or already-open brief.
 * Invisible to creators and to admin's normal "everything's fine" view
 * until reviewBrandBrief() (app/actions/brief.ts) approves it.
 */
export async function submitBriefAsBrand(input: BrandBriefCreateInput): Promise<BrandPortalResult> {
  const parsed = brandBriefCreateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: 'Not signed in.' };

  const { data: brand } = await supabase
    .from('brands')
    .select('id, name, contact_email')
    .eq('auth_user_id', user.id)
    .maybeSingle();
  if (!brand) return { ok: false, message: 'Not permitted.' };

  const { error } = await supabase.from('briefs').insert({
    brand_id: brand.id,
    title: parsed.data.title,
    message: parsed.data.message,
    created_by: brand.contact_email,
    origin: 'brand',
    review_status: 'pending',
    deliverables: parsed.data.deliverables || null,
    estimated_pay: parsed.data.estimatedPay || null,
    content_format: parsed.data.contentFormat.length > 0 ? parsed.data.contentFormat : null,
    deadline: parsed.data.deadline || null,
    required_platform: parsed.data.requiredPlatform.length > 0 ? parsed.data.requiredPlatform : null,
  });
  if (error) return { ok: false, message: 'Could not submit your brief — please try again.' };

  const confirmation = brandBriefSubmittedEmail(brand.name);
  await sendEmail(brand.contact_email, confirmation.subject, confirmation.html);

  const notify = adminBriefSubmittedNotifyEmail({
    brandName: brand.name,
    title: parsed.data.title,
    message: parsed.data.message,
  });
  await Promise.all(ADMIN_EMAILS.map((email) => sendEmail(email, notify.subject, notify.html)));

  revalidatePath(ROUTES.brand.dashboard);
  revalidatePath(ROUTES.brand.home);
  return { ok: true, message: "Submitted — BCN will review it shortly." };
}

