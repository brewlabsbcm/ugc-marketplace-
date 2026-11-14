import { redirect } from 'next/navigation';
import AuthPageShell from '@/components/shared/AuthPageShell';
import PasswordForm from '@/components/brand/PasswordForm';
import { getCurrentBrand } from '@/lib/auth/current';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Set up your account · blackcoffee network' };

/**
 * Reached from the sign-up or invite email's link. A session that isn't an
 * active brand is signed out; one that already set a password goes home.
 */
export default async function BrandCreatePasswordPage() {
  const brand = await getCurrentBrand();
  if (!brand || brand.status !== 'active') redirect(`${ROUTES.signOut}?reason=no_account`);
  if (brand.password_set_at) redirect(ROUTES.brand.home);

  return (
    <AuthPageShell title="Set up your account" audience="brand">
      <PasswordForm />
    </AuthPageShell>
  );
}
