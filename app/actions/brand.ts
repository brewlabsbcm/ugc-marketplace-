'use server';

import { ADMIN_SESSION_ENDED } from '@/lib/auth/messages';
import { z } from 'zod';
import { setLoginBlocked } from '@/lib/loginBlock';
import { sendBrandSetupLink } from '@/lib/brandSetup';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { can } from '@/lib/permissions';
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

const createBrandSchema = brandDetailsSchema.omit({ status: true }).extend({
  sendInvite: z.boolean(),
  /** The enquiry this brand is made from; it is marked converted. */
  leadId: z.string().uuid().optional(),
});

/**
 * BCN adding a brand itself (a client BCN already works with). The brand
 * gets a login with no password; nobody at BCN ever sets or sees it. With
 * `sendInvite`, they're emailed a link to set one now; otherwise BCN sends
 * it later from the brand's page.
 */
export async function createBrand(
  input: z.infer<typeof createBrandSchema>
): Promise<BrandActionResult & { brandId?: string }> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  if (!can(session.role, 'brands.create')) return { ok: false, message: 'Your role cannot create brands.' };

  const parsed = createBrandSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const admin = createAdminClient();

  const inUse = await findEmailUse(parsed.data.contactEmail);
  if (inUse) return { ok: false, message: emailTakenAdminMessage(inUse) };

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: parsed.data.contactEmail,
    email_confirm: true,
  });

  if (createError || !created.user) {
    const exists = createError?.message?.toLowerCase().includes('already');
    return { ok: false, message: exists ? 'That email already has a login on the platform.' : 'We couldn’t create their login. Nothing was saved; try again.' };
  }

  const { data: brand, error: brandError } = await admin
    .from('brands')
    .insert({
      auth_user_id: created.user.id,
      name: parsed.data.name,
      contact_email: parsed.data.contactEmail,
      contact_phone: parsed.data.contactPhone || null,
      status: 'active',
    })
    .select('id')
    .single();

  if (brandError || !brand) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, message: 'We couldn’t save the brand. Nothing was saved; try again.' };
  }

  if (parsed.data.leadId) {
    // Best effort: the brand exists either way; the enquiry just stops showing as open.
    await admin
      .from('leads')
      .update({ converted_brand_id: brand.id, status: 'contacted', updated_at: new Date().toISOString() })
      .eq('id', parsed.data.leadId)
      .is('converted_brand_id', null);
    revalidatePath(ROUTES.admin.leads);
  }

  let message = `${parsed.data.name} added.`;
  if (parsed.data.sendInvite) {
    const sent = await sendBrandSetupLink(admin, parsed.data.contactEmail, parsed.data.name);
    message = sent
      ? `${parsed.data.name} added. We emailed ${parsed.data.contactEmail} a link to set their password.`
      : `${parsed.data.name} added, but the invite email didn’t send. Send it again from their page.`;
  }

  revalidatePath(ROUTES.admin.brands);
  return { ok: true, message, brandId: brand.id };
}

/**
 * Emails a brand the link to their account: to set a password if they never
 * have, or to choose a new one if they've lost it. BCN never handles a
 * brand's password.
 */
export async function sendBrandAccessLink(brandId: string): Promise<BrandActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  if (!can(session.role, 'brands.create')) return { ok: false, message: 'Your role cannot manage brands.' };

  const admin = createAdminClient();
  const { data: brand } = await admin
    .from('brands')
    .select('name, contact_email, status, auth_user_id, password_set_at')
    .eq('id', brandId)
    .maybeSingle();
  if (!brand) return { ok: false, message: 'This brand no longer exists. Refresh the list.' };
  if (!brand.contact_email || !brand.auth_user_id) return { ok: false, message: 'This brand has no login email yet. Add one and save first.' };
  if (brand.status !== 'active') return { ok: false, message: 'Turn the brand on first; a turned-off brand can’t log in.' };

  const sent = await sendBrandSetupLink(admin, brand.contact_email, brand.name, brand.password_set_at ? 'reset' : 'setup');
  if (!sent) return { ok: false, message: 'The email didn’t send. Try again in a minute; System health shows why.' };
  return {
    ok: true,
    message: brand.password_set_at
      ? `We emailed ${brand.contact_email} a link to set a new password.`
      : `We emailed ${brand.contact_email} a link to set their password.`,
  };
}

export async function updateBrand(
  brandId: string,
  input: z.infer<typeof brandDetailsSchema>
): Promise<BrandActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  if (!can(session.role, 'brands.create')) return { ok: false, message: 'Your role cannot manage brands.' };

  const parsed = brandDetailsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const admin = createAdminClient();

  const { data: brand, error: fetchError } = await admin
    .from('brands')
    .select('auth_user_id, contact_email, status, password_set_at')
    .eq('id', brandId)
    .maybeSingle();
  if (fetchError || !brand) return { ok: false, message: 'This brand no longer exists. Refresh the list.' };

  if (parsed.data.contactEmail !== brand.contact_email) {
    const inUse = await findEmailUse(parsed.data.contactEmail, { brandId });
    if (inUse) return { ok: false, message: emailTakenAdminMessage(inUse) };
  }

  if (brand.auth_user_id && parsed.data.contactEmail !== brand.contact_email) {
    const { error: emailError } = await admin.auth.admin.updateUserById(brand.auth_user_id, {
      email: parsed.data.contactEmail,
    });
    if (emailError) return { ok: false, message: 'We couldn’t change their login email. Nothing was saved; try again.' };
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

  if (error) return { ok: false, message: 'We couldn’t save those changes. Try again.' };
  let message = 'Brand saved.';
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
