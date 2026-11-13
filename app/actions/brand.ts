'use server';

import { z } from 'zod';
import { setLoginBlocked } from '@/lib/loginBlock';
import { sendBrandSetupLink } from '@/lib/brandSetup';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { ROUTES } from '@/lib/routes';
import { emailTakenAdminMessage, findEmailUse } from '@/lib/emailUse';

export interface BrandActionResult {
  ok: boolean;
  message: string;
}

const brandDetailsSchema = z.object({
  name: z.string().trim().min(2, 'Name is required.').max(120),
  contactEmail: z.string().trim().toLowerCase().email("That email doesn't look right."),
  contactPhone: z.string().trim().max(20).optional(),
  status: z.enum(['active', 'inactive']),
});

const createBrandSchema = brandDetailsSchema.extend({
  password: z.string().min(8, 'At least 8 characters.'),
});

export async function createBrand(
  input: z.infer<typeof createBrandSchema>
): Promise<BrandActionResult & { brandId?: string }> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const parsed = createBrandSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const admin = createAdminClient();

  const inUse = await findEmailUse(parsed.data.contactEmail);
  if (inUse) return { ok: false, message: emailTakenAdminMessage(inUse) };

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: parsed.data.contactEmail,
    password: parsed.data.password,
    email_confirm: true,
  });

  if (createError || !created.user) {
    const exists = createError?.message?.toLowerCase().includes('already');
    return { ok: false, message: exists ? 'That email already has an account.' : 'Could not create the brand login.' };
  }

  const { data: brand, error: brandError } = await admin
    .from('brands')
    .insert({
      auth_user_id: created.user.id,
      name: parsed.data.name,
      contact_email: parsed.data.contactEmail,
      contact_phone: parsed.data.contactPhone || null,
      status: parsed.data.status,
      // Set directly here, not left for a create-password flow — admin
      // already chose the password above, same as the account being
      // immediately usable.
      password_set_at: new Date().toISOString(),
    })
    .select('id')
    .single();

  if (brandError || !brand) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, message: 'Could not save the brand.' };
  }
  if (parsed.data.status === 'inactive') await setLoginBlocked(admin, created.user.id, true);

  revalidatePath(ROUTES.admin.brands);
  return { ok: true, message: 'Created.', brandId: brand.id };
}

export async function updateBrand(
  brandId: string,
  input: z.infer<typeof brandDetailsSchema>
): Promise<BrandActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const parsed = brandDetailsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const admin = createAdminClient();

  const { data: brand, error: fetchError } = await admin
    .from('brands')
    .select('auth_user_id, contact_email, status, password_set_at')
    .eq('id', brandId)
    .maybeSingle();
  if (fetchError || !brand) return { ok: false, message: 'Brand not found.' };

  if (parsed.data.contactEmail !== brand.contact_email) {
    const inUse = await findEmailUse(parsed.data.contactEmail, { brandId });
    if (inUse) return { ok: false, message: emailTakenAdminMessage(inUse) };
  }

  if (brand.auth_user_id && parsed.data.contactEmail !== brand.contact_email) {
    const { error: emailError } = await admin.auth.admin.updateUserById(brand.auth_user_id, {
      email: parsed.data.contactEmail,
    });
    if (emailError) return { ok: false, message: 'Could not update the login email.' };
  }

  const { error } = await admin
    .from('brands')
    .update({
      name: parsed.data.name,
      contact_email: parsed.data.contactEmail,
      contact_phone: parsed.data.contactPhone || null,
      status: parsed.data.status,
    })
    .eq('id', brandId);

  if (error) return { ok: false, message: 'Could not save those changes.' };
  let message = 'Saved.';
  if (parsed.data.status !== brand.status) {
    await setLoginBlocked(admin, brand.auth_user_id, parsed.data.status === 'inactive');
    // A brand that signed up on the site has no password until BCN
    // activates it: this is when it gets its set-up link.
    if (parsed.data.status === 'active' && brand.auth_user_id && !brand.password_set_at) {
      const sent = await sendBrandSetupLink(admin, parsed.data.contactEmail, parsed.data.name);
      message = sent ? 'Saved. We emailed them a link to set their password.' : 'Saved, but the set-up email could not be sent. Try again.';
    }
  }

  revalidatePath(ROUTES.admin.brands);
  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  return { ok: true, message };
}

export async function resetBrandPassword(brandId: string, newPassword: string): Promise<BrandActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const parsed = z.string().min(8, 'At least 8 characters.').safeParse(newPassword);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const admin = createAdminClient();
  const { data: brand, error: fetchError } = await admin
    .from('brands')
    .select('auth_user_id')
    .eq('id', brandId)
    .maybeSingle();
  if (fetchError || !brand?.auth_user_id) return { ok: false, message: 'Brand not found.' };

  const { error } = await admin.auth.admin.updateUserById(brand.auth_user_id, { password: parsed.data });
  if (error) return { ok: false, message: 'Could not reset the password.' };

  // Covers a brand that self-serve-signed-up but never finished setting a
  // password themselves — admin setting one here makes the account usable
  // immediately either way, same as createBrand() above.
  await admin.from('brands').update({ password_set_at: new Date().toISOString() }).eq('id', brandId);

  return { ok: true, message: 'Password reset.' };
}

