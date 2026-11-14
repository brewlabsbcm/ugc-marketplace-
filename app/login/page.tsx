import Link from 'next/link';
import AuthPageShell from '@/components/shared/AuthPageShell';
import UnifiedLoginForm from '@/components/shared/UnifiedLoginForm';
import { safeNext } from '@/lib/safeRedirect';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Log in · blackcoffee network' };

/** Why someone landed here, shown above the form. */
const REASON_MESSAGE: Record<string, { tone: 'info' | 'error'; text: string }> = {
  signed_out: { tone: 'info', text: 'You’re logged out.' },
  link_expired: { tone: 'error', text: 'That link has expired or was already used. Log in, or use “Forgot password?” to get a new one.' },
  link_broken: { tone: 'error', text: 'That link didn’t work. Log in, or use “Forgot password?” to get a new one.' },
  inactive: { tone: 'error', text: 'This account is turned off. Write to brew@blackcoffee.media if you think that’s a mistake.' },
  left: { tone: 'error', text: 'This creator account is closed. Write to brew@blackcoffee.media to rejoin.' },
  no_account: { tone: 'error', text: 'We couldn’t find an account for that login. Log in again, or write to brew@blackcoffee.media.' },
  session_expired: { tone: 'info', text: 'Your session ended. Log in again to carry on.' },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reason?: string }> }) {
  const { next, reason } = await searchParams;
  return (
    <AuthPageShell
      title="Log in"
      sub="One login for creators, brands and the BCN team."
      footer={
        <>
          New here? <Link href={ROUTES.becomeCreatorApply}>Apply as a creator</Link> or{' '}
          <Link href={ROUTES.brand.signup}>sign up as a brand</Link>.
        </>
      }
    >
      <UnifiedLoginForm next={next ? safeNext(next) : undefined} notice={reason ? REASON_MESSAGE[reason] : undefined} />
    </AuthPageShell>
  );
}
