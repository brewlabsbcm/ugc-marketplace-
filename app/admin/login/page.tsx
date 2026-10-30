import LoginForm from '@/components/admin/LoginForm';
import AuthPageShell from '@/components/shared/AuthPageShell';

export const metadata = { title: 'Admin · blackcoffee network' };

export default function AdminLoginPage() {
  return (
    <AuthPageShell title="Admin">
      <LoginForm />
    </AuthPageShell>
  );
}
