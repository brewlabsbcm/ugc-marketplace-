'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { ROUTES } from '@/lib/routes';
import type { BriefDecision } from '@/lib/types';

export interface BriefActionResult {
  ok: boolean;
  message: string;
}

const briefInputSchema = z.object({
  title: z.string().trim().min(2, 'Title chahiye.').max(120),
  message: z.string().trim().max(4000),
  creatorIds: z.array(z.string().uuid()).min(1, 'Shortlist at least one creator.'),
});

export type BriefFormInput = z.infer<typeof briefInputSchema>;

async function replaceShortlist(briefId: string, creatorIds: string[]) {
  const admin = createAdminClient();
  const { error: deleteError } = await admin.from('brief_creators').delete().eq('brief_id', briefId);
  if (deleteError) throw deleteError;

  const { error: insertError } = await admin
    .from('brief_creators')
    .insert(creatorIds.map((creator_id) => ({ brief_id: briefId, creator_id })));
  if (insertError) throw insertError;
}

export async function createBrief(
  brandId: string,
  input: BriefFormInput
): Promise<BriefActionResult & { briefId?: string }> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const parsed = briefInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('briefs')
    .insert({
      brand_id: brandId,
      title: parsed.data.title,
      message: parsed.data.message,
      created_by: session.email,
    })
    .select('id')
    .single();

  if (error || !data) return { ok: false, message: 'Could not create the brief.' };

  try {
    await replaceShortlist(data.id, parsed.data.creatorIds);
  } catch {
    return { ok: false, message: 'Brief created, but the shortlist failed to save.' };
  }

  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  return { ok: true, message: 'Created.', briefId: data.id };
}

export async function updateBrief(briefId: string, brandId: string, input: BriefFormInput): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const parsed = briefInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const admin = createAdminClient();
  const { error } = await admin
    .from('briefs')
    .update({ title: parsed.data.title, message: parsed.data.message })
    .eq('id', briefId);

  if (error) return { ok: false, message: 'Could not update the brief.' };

  try {
    await replaceShortlist(briefId, parsed.data.creatorIds);
  } catch {
    return { ok: false, message: 'Brief updated, but the shortlist failed to save.' };
  }

  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  return { ok: true, message: 'Saved.' };
}

/** A fresh round for a repeat campaign: same shortlist, decisions reset to
 *  `pending` rather than carried over — a new brief is a new ask. */
export async function duplicateBrief(
  briefId: string,
  brandId: string
): Promise<BriefActionResult & { briefId?: string }> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();

  const { data: original, error: fetchError } = await admin
    .from('briefs')
    .select('title, message')
    .eq('id', briefId)
    .maybeSingle();
  if (fetchError || !original) return { ok: false, message: 'Brief not found.' };

  const { data: links, error: linksError } = await admin
    .from('brief_creators')
    .select('creator_id')
    .eq('brief_id', briefId);
  if (linksError) return { ok: false, message: 'Could not read the shortlist.' };

  const { data: created, error: createError } = await admin
    .from('briefs')
    .insert({
      brand_id: brandId,
      title: `${original.title} (copy)`,
      message: original.message,
      created_by: session.email,
    })
    .select('id')
    .single();
  if (createError || !created) return { ok: false, message: 'Could not duplicate the brief.' };

  if (links.length > 0) {
    try {
      await replaceShortlist(
        created.id,
        links.map((l) => l.creator_id)
      );
    } catch {
      return { ok: false, message: 'Brief duplicated, but the shortlist failed to copy.' };
    }
  }

  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  return { ok: true, message: 'Duplicated.', briefId: created.id };
}

export async function deleteBrief(briefId: string, brandId: string): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { error } = await admin.from('briefs').delete().eq('id', briefId);
  if (error) return { ok: false, message: 'Could not delete this brief.' };

  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  return { ok: true, message: 'Deleted.' };
}

/** Admin can override a brand's own accept/reject call — the service-role
 *  client bypasses the trigger that otherwise blocks anyone but the owning
 *  brand or an admin session from touching a decision. */
export async function adminSetDecision(
  briefId: string,
  creatorId: string,
  decision: BriefDecision,
  brandId: string
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_creators')
    .update({ decision })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId);

  if (error) return { ok: false, message: 'Could not update that decision.' };

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  return { ok: true, message: 'Updated.' };
}
