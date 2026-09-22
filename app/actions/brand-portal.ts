'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCreatorContact } from '@/lib/data/admin';
import { sendEmail } from '@/lib/email';
import { brandDecisionEmail } from '@/lib/emails/creator';
import { ROUTES } from '@/lib/routes';

export interface BrandPortalResult {
  ok: boolean;
  message: string;
}

const decisionSchema = z.enum(['accepted', 'rejected']);

/**
 * Runs under the brand's own Supabase session, not the service-role client.
 * RLS on brief_creators (see migration 0008) is what actually restricts
 * this to the caller's own briefs — brief_creators_guard also blocks
 * touching anything but decision/decided_at even on a row they do own.
 */
export async function submitDecision(
  briefId: string,
  creatorId: string,
  decision: 'accepted' | 'rejected'
): Promise<BrandPortalResult> {
  const parsed = decisionSchema.safeParse(decision);
  if (!parsed.success) return { ok: false, message: 'Invalid decision.' };

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: 'Not signed in.' };

  const { error } = await supabase
    .from('brief_creators')
    .update({ decision: parsed.data })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId);

  if (error) return { ok: false, message: 'Could not save your decision.' };

  // Reading the creator's contact details and the brief's title goes
  // through the service role, same as getBrandDashboard() already does
  // (see DECISIONS.md) — the brand's own RLS-bound client has no read
  // policy on `creators` at all, only the brief_creators row it just wrote.
  const admin = createAdminClient();
  const [contact, brief] = await Promise.all([
    getCreatorContact(admin, creatorId),
    admin.from('briefs').select('title').eq('id', briefId).maybeSingle(),
  ]);
  if (contact) {
    const { subject, html } = brandDecisionEmail(contact.fullName, brief.data?.title ?? 'your campaign', parsed.data);
    await sendEmail(contact.email, subject, html);
  }

  revalidatePath(ROUTES.brand.dashboard);
  return { ok: true, message: 'Saved.' };
}

const briefEditSchema = z.object({
  title: z.string().trim().min(2, 'Title is required.').max(120),
  message: z.string().trim().max(4000),
});

export type BrandBriefEditInput = z.infer<typeof briefEditSchema>;

/**
 * A brand's edit surface for its own brief — title and message only, the
 * same "basic details" admin's BriefForm exposes, deliberately not the
 * whole form: no creatorIds here, so there's no way for a brand to touch
 * the shortlist through this action. Runs under the brand's own session,
 * same as submitDecision above — migration 0020's RLS policy is the real
 * boundary on which brief this can reach, and its guard trigger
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
  revalidatePath(ROUTES.brand.approvals);
  return { ok: true, message: 'Saved.' };
}

