import Link from 'next/link';
import AuthPageShell from '@/components/shared/AuthPageShell';
import ForgotPasswordForm from '@/components/creator/ForgotPasswordForm';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Forgot password · blackcoffee network' };

export default function ForgotPasswordPage() {
  return (
    <AuthPageShell title="Reset your password" sub="Enter the email you log in with. We’ll send a link to set a new password." footer={<Link href={ROUTES.login}>Back to log in</Link>}>
      <ForgotPasswordForm />
    </AuthPageShell>
  );
}
