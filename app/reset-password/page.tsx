import { redirect } from 'next/navigation';
import AuthPageShell from '@/components/shared/AuthPageShell';
import PasswordForm from '@/components/creator/PasswordForm';
import BrandPasswordForm from '@/components/brand/PasswordForm';
import { getCurrentBrand, getCurrentCreator } from '@/lib/auth/current';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Set a new password · blackcoffee network' };

/**
 * Where the reset email's link lands (through /auth/callback, which has
 * already turned the link into a session). Works for approved creators and
 * active brands; any other session is signed out.
 */
export default async function ResetPasswordPage() {
  const [creator, brand] = await Promise.all([getCurrentCreator(), getCurrentBrand()]);

  if (brand?.status === 'active') {
    return (
      <AuthPageShell title="Set a new password" sub="At least 8 characters. You’ll stay logged in.">
        <BrandPasswordForm submitLabel="Set new password" />
      </AuthPageShell>
    );
  }
  if (!creator || creator.status !== 'approved') redirect(`${ROUTES.signOut}?reason=no_account`);

  return (
    <AuthPageShell title="Set a new password" sub="At least 8 characters. You’ll stay logged in.">
      <PasswordForm submitLabel="Set new password" />
    </AuthPageShell>
  );
}
