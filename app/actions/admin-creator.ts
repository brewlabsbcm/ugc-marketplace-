'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { adminCreatorEditSchema, type AdminCreatorEditInput } from '@/lib/schemas/creator';
import { ROUTES } from '@/lib/routes';

export interface AdminCreatorEditResult {
  ok: boolean;
  message: string;
}

/**
 * Admin's edit surface for a creator's own row. Categories are handled
 * separately from the rest of the row — they live in creator_categories,
 * not creators.category_id (that column stays the creator's own pick,
 * untouched here). Replace-all on save, same pattern as brief_creators.
 */
export async function updateCreatorProfile(
  creatorId: string,
  input: AdminCreatorEditInput
): Promise<AdminCreatorEditResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const parsed = adminCreatorEditSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createAdminClient();

  const { error } = await supabase
    .from('creators')
    .update({
      full_name: parsed.data.fullName,
      city: parsed.data.city,
      phone: parsed.data.phone,
      email: parsed.data.email,
      gender: parsed.data.gender,
      age_group: parsed.data.ageGroup,
      referred_by: parsed.data.referredBy || null,
      content_styles: parsed.data.contentStyles,
      languages: parsed.data.languages,
      equipment: parsed.data.equipment,
      turnaround: parsed.data.turnaround,
      rate_band: parsed.data.rateBand,
      bio: parsed.data.bio,
      availability: parsed.data.availability,
      shoot_capacity: parsed.data.availability === 'Not available' ? null : parsed.data.shootCapacity,
    })
    .eq('id', creatorId);

  if (error) return { ok: false, message: 'Could not save those changes.' };

  const { error: deleteError } = await supabase.from('creator_categories').delete().eq('creator_id', creatorId);
  if (deleteError) return { ok: false, message: 'Saved the profile, but the categories failed to update.' };

  const { error: insertError } = await supabase
    .from('creator_categories')
    .insert(parsed.data.categoryIds.map((category_id) => ({ creator_id: creatorId, category_id })));
  if (insertError) return { ok: false, message: 'Saved the profile, but the categories failed to update.' };

  revalidatePath(ROUTES.admin.creators);
  revalidatePath(ROUTES.admin.approved);
  revalidatePath(ROUTES.admin.archived);
  revalidatePath(`${ROUTES.admin.creators}/${creatorId}/edit`);

  return { ok: true, message: 'Saved.' };
}
