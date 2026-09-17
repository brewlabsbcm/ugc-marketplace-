import { redirect } from 'next/navigation';
import AuthPageShell from '@/components/shared/AuthPageShell';
import PasswordForm from '@/components/creator/PasswordForm';
import { getCurrentCreator } from '@/lib/data/creator';
import { createClient } from '@/lib/supabase/server';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Set a new password · blackcoffee. UGC' };

/**
 * Landed on from the recovery email's link (via /auth/callback), which has
 * already exchanged the token for a real session — getCurrentCreator()
 * either resolves that session's creator row, or this link was bad/expired
 * and there's no session to act on. `sendPasswordResetLink` (app/actions/
 * auth.ts) refuses to email a non-approved creator in the first place, but
 * this checks status again server-side rather than trusting that upstream
 * gate alone — a stale legacy session shouldn't get through either.
 */
export default async function ResetPasswordPage() {
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);
  if (creator.status !== 'approved') {
    await createClient().auth.signOut();
    redirect(ROUTES.creator.login);
  }

  return (
    <AuthPageShell title="Set a new password.">
      <PasswordForm submitLabel="Set new password" />
    </AuthPageShell>
  );
}
