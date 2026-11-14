import SetPasswordForm from '@/components/admin/SetPasswordForm';
import AuthPageShell from '@/components/shared/AuthPageShell';

export const metadata = { title: 'Set your password · blackcoffee network' };

/** From the email an owner's invite sends (app/actions/staff.ts). */
export default async function StaffSetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthPageShell title="Set your password" sub="For your BCN admin login. You’ll also get a code by email each time you log in.">
      <SetPasswordForm token={token ?? ''} />
    </AuthPageShell>
  );
}
