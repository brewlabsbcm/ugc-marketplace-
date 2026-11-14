import { redirect } from 'next/navigation';
import AuthPageShell from '@/components/shared/AuthPageShell';
import PasswordForm from '@/components/creator/PasswordForm';
import { getCurrentCreator } from '@/lib/auth/current';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Create a password · blackcoffee network' };

/**
 * Reached from the approval email's link. Only an approved creator without
 * a password gets the form; any other session is signed out, the same way
 * as no session at all, so nothing about an application's status leaks.
 */
export default async function CreatePasswordPage() {
  const creator = await getCurrentCreator();
  if (!creator || creator.status !== 'approved') redirect(`${ROUTES.signOut}?reason=no_account`);
  if (creator.password_set_at) redirect(ROUTES.creator.dashboard);

  return (
    <AuthPageShell title="Create your password" sub="One last step before your portal opens. You’ll log in with your email and this password." audience="creator">
      <PasswordForm submitLabel="Create password" />
    </AuthPageShell>
  );
}
