import Link from 'next/link';
import AuthPageShell from '@/components/shared/AuthPageShell';
import SignupForm from '@/components/brand/SignupForm';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Brand sign-up · blackcoffee network' };

export default function BrandSignupPage() {
  return (
    <AuthPageShell
      title="Create a brand account"
      sub="BCN checks every new brand, then emails you a link to set your password."
      audience="brand"
      footer={
        <>
          Already have an account? <Link href={ROUTES.login}>Log in</Link>
        </>
      }
    >
      <SignupForm />
    </AuthPageShell>
  );
}
