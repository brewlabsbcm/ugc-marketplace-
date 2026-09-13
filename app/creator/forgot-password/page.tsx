import Link from 'next/link';
import AuthPageShell from '@/components/shared/AuthPageShell';
import ForgotPasswordForm from '@/components/creator/ForgotPasswordForm';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Forgot password · blackcoffee. UGC' };

export default function ForgotPasswordPage() {
  return (
    <AuthPageShell title="Forgot your password?" footer={<Link href={ROUTES.creator.login}>Back to login</Link>}>
      <ForgotPasswordForm />
    </AuthPageShell>
  );
}
