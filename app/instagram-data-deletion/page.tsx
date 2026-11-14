import LegalFrame from '@/components/shared/LegalFrame';
import styles from '@/components/shared/LegalPage.module.css';

export const metadata = { title: 'Instagram data deletion · blackcoffee network', robots: { index: false } };

/**
 * Where Meta sends someone who asked for their Instagram data to be
 * deleted (app/api/instagram/data-deletion answers with this address). The
 * deletion has already happened by the time they land here.
 */
export default async function InstagramDataDeletionPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const raw = (await searchParams).code ?? '';
  const code = /^[a-f0-9]{6,32}$/.test(raw) ? raw : null;
  return (
    <LegalFrame
      title="Instagram data deletion"
      updated="What happens when you remove BCN from Instagram"
      contents={['1. Your request', '2. What is deleted', '3. Questions']}
    >
      <section>
        <h2 id="s1">1. Your request</h2>
        {code ? (
          <p>
            Done. Everything blackcoffee network held from your Instagram account has been deleted. Your confirmation
            code is <strong>{code}</strong>.
          </p>
        ) : (
          <p>
            When you remove blackcoffee network from your Instagram account, or ask Instagram to delete your data, we
            delete it straight away.
          </p>
        )}
      </section>
      <section>
        <h2 id="s2">2. What is deleted</h2>
        <p>
          The connection to your account, your follower, reach and engagement numbers, and your audience breakdown.
          The handle you typed on your creator profile stays, so BCN can still find your work. To remove that too, or
          your whole creator account, write to us.
        </p>
      </section>
      <section>
        <h2 id="s3">3. Questions</h2>
        <p>
          Write to <a href="mailto:brew@blackcoffee.media">brew@blackcoffee.media</a>
          {code ? ' with your confirmation code.' : '.'}
        </p>
      </section>
    </LegalFrame>
  );
}
