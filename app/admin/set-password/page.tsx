import SetPasswordForm from '@/components/admin/SetPasswordForm';
import AuthPageShell from '@/components/shared/AuthPageShell';

export const metadata = { title: 'Set your password · blackcoffee network' };

/** From the email an owner's invite sends (app/actions/staff.ts). */
export default async function StaffSetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthPageShell title="Set your password">
      <SetPasswordForm token={token ?? ''} />
    </AuthPageShell>
  );
}
