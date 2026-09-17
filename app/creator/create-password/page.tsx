import { redirect } from 'next/navigation';
import AuthPageShell from '@/components/shared/AuthPageShell';
import PasswordForm from '@/components/creator/PasswordForm';
import { getCurrentCreator } from '@/lib/data/creator';
import { createClient } from '@/lib/supabase/server';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/creator/creator.module.css';

export const metadata = { title: 'Secure your account · blackcoffee. UGC' };

/**
 * Reached only from an approval email's link now — applying no longer
 * auto-logs anyone in (see DECISIONS.md 2026-09-16). A session that isn't
 * `approved` here is either stale (a legacy pre-rework applicant) or the
 * result of forgot-password being asked for by someone who was never
 * approved — either way it gets signed out rather than allowed through,
 * same destination as no session at all so nothing about status leaks.
 */
export default async function CreatePasswordPage() {
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);
  if (creator.status !== 'approved') {
    await createClient().auth.signOut();
    redirect(ROUTES.creator.login);
  }
  if (creator.password_set_at) redirect(ROUTES.creator.dashboard);

  return (
    <AuthPageShell title="Create a password.">
      <p className={styles.authSub}>
        One last step — set a password so you can log back in anytime, no email link needed.
      </p>
      <PasswordForm submitLabel="Create password" />
    </AuthPageShell>
  );
}
