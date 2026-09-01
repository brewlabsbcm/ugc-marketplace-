'use server';

import { z } from 'zod';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ROUTES } from '@/lib/routes';

export interface BrandAuthResult {
  ok: boolean;
  message: string;
}

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

/**
 * Password sign-in against Supabase Auth — same infrastructure as creator
 * magic links, different grant. Admin sets the password when creating the
 * brand (app/actions/brand.ts); there's no self-signup.
 */
export async function brandSignIn(_prev: BrandAuthResult | null, formData: FormData): Promise<BrandAuthResult> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  const invalid: BrandAuthResult = { ok: false, message: 'Invalid email or password.' };
  if (!parsed.success) return invalid;

  const supabase = createClient();
  const { data: signedIn, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !signedIn.user) return invalid;

  const { data: brand } = await supabase
    .from('brands')
    .select('status')
    .eq('auth_user_id', signedIn.user.id)
    .maybeSingle();

  if (!brand) {
    await supabase.auth.signOut();
    return invalid;
  }

  if (brand.status !== 'active') {
    await supabase.auth.signOut();
    return { ok: false, message: 'This account is inactive. Contact BCM.' };
  }

  redirect(ROUTES.brand.dashboard);
}
