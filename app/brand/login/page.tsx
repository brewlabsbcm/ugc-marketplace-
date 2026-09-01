import AuthPageShell from '@/components/shared/AuthPageShell';
import LoginForm from '@/components/brand/LoginForm';

export const metadata = { title: 'Brand login · blackcoffee. UGC' };

export default function BrandLoginPage() {
  return (
    <AuthPageShell title="Brand login">
      <LoginForm />
    </AuthPageShell>
  );
}
