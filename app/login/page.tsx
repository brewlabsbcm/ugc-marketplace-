import Link from 'next/link';
import AuthPageShell from '@/components/shared/AuthPageShell';
import UnifiedLoginForm from '@/components/shared/UnifiedLoginForm';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Login · blackcoffee. UGC' };

export default function UnifiedLoginPage() {
  return (
    <AuthPageShell
      title="Welcome back."
      footer={
        <>
          Not a partner yet? <Link href={ROUTES.becomeCreator}>Apply as a creator</Link> or{' '}
          <Link href={ROUTES.brand.signup}>sign up as a brand</Link>.
        </>
      }
    >
      <UnifiedLoginForm />
    </AuthPageShell>
  );
}
