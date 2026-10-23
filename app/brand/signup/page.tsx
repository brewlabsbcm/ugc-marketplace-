import Link from 'next/link';
import AuthPageShell from '@/components/shared/AuthPageShell';
import SignupForm from '@/components/brand/SignupForm';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Brand signup · blackcoffee. UGC' };

export default function BrandSignupPage() {
  return (
    <AuthPageShell
      title="Create your brand account"
      footer={
        <>
          Already have an account? <Link href={ROUTES.brand.login}>Log in</Link>
        </>
      }
    >
      <SignupForm />
    </AuthPageShell>
  );
}
