import { redirect } from 'next/navigation';
import AuthPageShell from '@/components/shared/AuthPageShell';
import PasswordForm from '@/components/creator/PasswordForm';
import { getCurrentCreator } from '@/lib/data/creator';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Set a new password · blackcoffee. UGC' };

/** Landed on from the recovery email's link (via /auth/callback), which has
 *  already exchanged the token for a real session — getCurrentCreator()
 *  either resolves that session's creator row, or this link was bad/expired
 *  and there's no session to act on. */
export default async function ResetPasswordPage() {
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);

  return (
    <AuthPageShell title="Set a new password.">
      <PasswordForm submitLabel="Set new password" />
    </AuthPageShell>
  );
}
