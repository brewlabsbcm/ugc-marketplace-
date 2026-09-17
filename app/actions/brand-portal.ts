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

