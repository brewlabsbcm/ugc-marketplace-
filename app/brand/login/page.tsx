import Link from 'next/link';
import AuthPageShell from '@/components/shared/AuthPageShell';
import LoginForm from '@/components/brand/LoginForm';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Brand login · blackcoffee. UGC' };

export default function BrandLoginPage() {
  return (
    <AuthPageShell
      title="Brand login"
      footer={
        <>
          New here? <Link href={ROUTES.brand.signup}>Create an account</Link>
        </>
      }
    >
      <LoginForm />
    </AuthPageShell>
  );
}
