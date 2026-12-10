'use server';

import { ADMIN_SESSION_ENDED } from '@/lib/auth/messages';
import { passwordLink } from '@/lib/auth/passwordLink';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { approvedEmail } from '@/lib/emails/creator';
import { sendEmail } from '@/lib/email';
import { can } from '@/lib/permissions';
import { getAdminSession } from '@/lib/admin/guard';
import { adminCreatorEditSchema, type AdminCreatorEditInput } from '@/lib/schemas/creator';
import { ROUTES } from '@/lib/routes';
import { emailTakenAdminMessage, findEmailUse } from '@/lib/emailUse';
import { getCreatorForEdit, type CreatorRow } from '@/lib/data/admin';

/** A creator's profile for the side panel on a brief. Admins only. */
export async function previewCreator(creatorId: string): Promise<CreatorRow | null> {
  const viewer = await getAdminSession();
  // Profiles and sample work are for choosing creators.
  if (!viewer || !can(viewer.role, 'creators.approve')) return null;
  return getCreatorForEdit(creatorId);
}

export interface AdminCreatorEditResult {
  ok: boolean;
  message: string;
}

/**
 * Admin's edit surface for a creator's own row. Categories are handled
 * separately from the rest of the row, they live in creator_categories,
 * not creators.category_id (that column stays the creator's own pick,
 * untouched here). Replace-all on save, same pattern as brief_creators.
 */
export async function updateCreatorProfile(
  creatorId: string,
  input: AdminCreatorEditInput
): Promise<AdminCreatorEditResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  if (!can(session.role, 'creators.approve')) return { ok: false, message: 'Only Super Admins and Executors can change creators.' };

  const parsed = adminCreatorEditSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createAdminClient();

  if (parsed.data.email) {
    const inUse = await findEmailUse(parsed.data.email, { creatorId });
    if (inUse) return { ok: false, message: emailTakenAdminMessage(inUse) };
  }

  const { error } = await supabase
    .from('creators')
    .update({
      full_name: parsed.data.fullName,
      city: parsed.data.city || null,
      phone: parsed.data.phone || null,
      email: parsed.data.email || null,
      gender: parsed.data.gender ?? null,
      age_group: parsed.data.ageGroup ?? null,
      referred_by: parsed.data.referredBy || null,
      content_styles: parsed.data.contentStyles,
      languages: parsed.data.languages,
      equipment: parsed.data.equipment,
      turnaround: parsed.data.turnaround ?? null,
      rate_band: parsed.data.rateBand ?? null,
      bio: parsed.data.bio,
    })
    .eq('id', creatorId);

  if (error) return { ok: false, message: 'Could not save those changes.' };

  const { error: deleteError } = await supabase.from('creator_categories').delete().eq('creator_id', creatorId);
  if (deleteError) return { ok: false, message: 'Saved the profile, but the categories failed to update.' };

  if (parsed.data.categoryIds.length > 0) {
    const { error: insertError } = await supabase
      .from('creator_categories')
      .insert(parsed.data.categoryIds.map((category_id) => ({ creator_id: creatorId, category_id })));
    if (insertError) return { ok: false, message: 'Saved the profile, but the categories failed to update.' };
  }

  revalidatePath(ROUTES.admin.creators);
  revalidatePath(`${ROUTES.admin.creators}/${creatorId}/edit`);

  return { ok: true, message: 'Saved.' };
}

/**
 * Gives a creator BCN added from its own records (no login yet, migration
 * 0044) access to the creator portal: makes their login, links it to their
 * record, and emails them the same "set your password" link an approved
 * applicant gets. From then on they see their campaigns, scripts, videos
 * and payments in their dashboard.
 */
export async function inviteCreator(creatorId: string): Promise<AdminCreatorEditResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  if (!can(session.role, 'creators.approve')) return { ok: false, message: 'Only Super Admins and Executors can change creators.' };

  const admin = createAdminClient();
  const { data: creator } = await admin
    .from('creators')
    .select('id, full_name, email, status, auth_user_id')
    .eq('id', creatorId)
    .maybeSingle();
  if (!creator) return { ok: false, message: 'Not found.' };
  if (creator.auth_user_id) return { ok: false, message: 'They already have a login.' };
  if (!creator.email) return { ok: false, message: 'Add their email first (Edit profile).' };
  if (creator.status !== 'approved') return { ok: false, message: 'Only approved creators can be invited.' };
  const inUse = await findEmailUse(creator.email, { creatorId: creator.id });
  if (inUse) return { ok: false, message: emailTakenAdminMessage(inUse) };

  const { data: created, error: createError } = await admin.auth.admin.createUser({ email: creator.email, email_confirm: true });
  if (createError || !created.user) {
    const exists = createError?.message?.toLowerCase().includes('already');
    return { ok: false, message: exists ? 'That email already has an account on the platform.' : 'Could not create their login.' };
  }

  const { error: linkError } = await admin.from('creators').update({ auth_user_id: created.user.id }).eq('id', creator.id);
  if (linkError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, message: 'Could not link their login. Nothing was sent.' };
  }

  const actionLink = await passwordLink(admin, creator.email, ROUTES.creator.createPassword);
  const mail = actionLink ? approvedEmail(creator.full_name, actionLink) : null;
  const sent = mail ? await sendEmail(creator.email, mail.subject, mail.html, { context: { creatorId: creator.id } }) : false;

  revalidatePath(`${ROUTES.admin.creators}/${creator.id}`);
  return sent
    ? { ok: true, message: `Invited. ${creator.full_name} has an email to set a password.` }
    : { ok: true, message: 'Their login is ready, but the email failed. They can use "Forgot password?" on the login page.' };
}
