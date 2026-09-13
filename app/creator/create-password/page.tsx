import { redirect } from 'next/navigation';
import AuthPageShell from '@/components/shared/AuthPageShell';
import PasswordForm from '@/components/creator/PasswordForm';
import { getCurrentCreator } from '@/lib/data/creator';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/creator/creator.module.css';

export const metadata = { title: 'Secure your account · blackcoffee. UGC' };

/** Mandatory, one-time — every creator hits this once, right after signup,
 *  before anything else (see the password_set_at gate repeated at the top
 *  of every other creator page, and migration 0017). */
export default async function CreatePasswordPage() {
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);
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
