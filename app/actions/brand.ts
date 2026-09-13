'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { ROUTES } from '@/lib/routes';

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
    })
    .select('id')
    .single();

  if (brandError || !brand) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, message: 'Could not save the brand.' };
  }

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
    .select('auth_user_id, contact_email')
    .eq('id', brandId)
    .maybeSingle();
  if (fetchError || !brand) return { ok: false, message: 'Brand not found.' };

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

  revalidatePath(ROUTES.admin.brands);
  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  return { ok: true, message: 'Saved.' };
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

  return { ok: true, message: 'Password reset.' };
}

export async function deleteBrand(brandId: string): Promise<BrandActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { data: brand, error: fetchError } = await admin
    .from('brands')
    .select('auth_user_id')
    .eq('id', brandId)
    .maybeSingle();
  if (fetchError || !brand) return { ok: false, message: 'Brand not found.' };

  const { error } = await admin.from('brands').delete().eq('id', brandId);
  if (error) return { ok: false, message: 'Could not delete this brand.' };

  if (brand.auth_user_id) await admin.auth.admin.deleteUser(brand.auth_user_id);

  revalidatePath(ROUTES.admin.brands);
  return { ok: true, message: 'Deleted.' };
}
