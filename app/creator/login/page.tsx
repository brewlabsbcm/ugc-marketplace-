import Link from 'next/link';
import AuthPageShell from '@/components/shared/AuthPageShell';
import LoginForm from '@/components/creator/LoginForm';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Creator login · blackcoffee. UGC' };

const CALLBACK_ERROR_MESSAGE: Record<string, string> = {
  missing_token: "That link looks broken — use \"Forgot password?\" below to get a new one.",
  expired: "That link's expired or was already used — use \"Forgot password?\" below to get a new one.",
};

export default function CreatorLoginPage({ searchParams }: { searchParams: { error?: string } }) {
  const initialError = searchParams.error
    ? CALLBACK_ERROR_MESSAGE[searchParams.error] ?? 'That link stopped working — use "Forgot password?" below to get a new one.'
    : undefined;

  return (
    <AuthPageShell
      title="Welcome back."
      footer={
        <>
          Not a partner yet? <Link href={ROUTES.creator.apply}>Apply here</Link>
        </>
      }
    >
      <LoginForm initialError={initialError} />
    </AuthPageShell>
  );
}
