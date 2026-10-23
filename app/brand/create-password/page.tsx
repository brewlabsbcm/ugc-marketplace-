import { redirect } from 'next/navigation';
import AuthPageShell from '@/components/shared/AuthPageShell';
import PasswordForm from '@/components/brand/PasswordForm';
import { createClient } from '@/lib/supabase/server';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/brand/brand.module.css';

export const metadata = { title: 'Set up your account · blackcoffee. UGC' };

/**
 * Reached only from a self-serve signup's emailed recovery link (see
 * app/actions/brand-auth.ts: brandSignUp) — same shape as a creator's own
 * /creator/create-password. A session that isn't a brand at all, or one
 * that already set a password, gets redirected rather than shown this
 * again.
 */
export default async function BrandCreatePasswordPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(ROUTES.brand.login);

  const { data: brand } = await supabase.from('brands').select('password_set_at').eq('auth_user_id', user.id).maybeSingle();
  if (!brand) {
    await supabase.auth.signOut();
    redirect(ROUTES.brand.login);
  }
  if (brand.password_set_at) redirect(ROUTES.brand.home);

  return (
    <AuthPageShell title="Set up your account.">
      <p className={styles.authSub}>One last step — set a password so you can log back in anytime.</p>
      <PasswordForm />
    </AuthPageShell>
  );
}
