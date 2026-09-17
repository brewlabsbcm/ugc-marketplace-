import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/shared/LegalPage.module.css';

export const metadata = { title: 'Terms of Service · blackcoffee. UGC' };

const EMAIL = 'brew@blackcoffee.media';

export default function TermsPage() {
  return (
    <div className={styles.page}>
      <div className={styles.top}>
        <Link href={ROUTES.home} className={styles.brand}>
          blackcoffee<span>.</span>
        </Link>
      </div>

      <div className={styles.body}>
        <h1 className={styles.title}>Terms of Service</h1>
        <p className={styles.updated}>Last updated 15 September 2026</p>

        <div className={styles.notice}>
          <p>
            Written to match how this platform actually works, not a generic template — but it has not been
            reviewed by a lawyer. Have it checked before relying on it for real commercial campaigns.
          </p>
        </div>

        <h2>What this is</h2>
        <p>
          blackcoffee. UGC is operated by BlackCoffee Media LLP (&ldquo;BCM,&rdquo; &ldquo;we&rdquo;). It&rsquo;s
          a managed roster connecting content creators with brands for user-generated-content campaigns. By
          applying as a creator, by using a brand account issued to you, or by otherwise using this platform, you
          agree to these terms.
        </p>

        <h2>If you&rsquo;re a creator</h2>
        <ul>
          <li>Applying to the roster is free. There is no fee to apply or to remain on the roster.</li>
          <li>Applications are reviewed by a person, typically within 48 hours, and can be approved, rejected, or kept under review.</li>
          <li>The information you submit in your application must be accurate — your equipment, turnaround time, follower counts, and sample work are what briefs get matched against.</li>
          <li>Once shortlisted and approved for a brief, BCM shares a script with you. You produce and submit a video based on that script and whatever product you were sent; BCM reviews it and may request revisions.</li>
          <li>You&rsquo;re paid by BCM directly, not by the brand — you invoice us. The published pay cycle is fifteen days from invoicing; exact commercial terms (rate, revision rounds, usage rights for the finished video) are agreed per campaign and communicated to you before you shoot.</li>
          <li>You&rsquo;re responsible for the content you submit — it must be your own work, must not infringe anyone else&rsquo;s rights, and must not misrepresent your following, engagement, or identity.</li>
          <li>You can deactivate your own account at any time from Settings.</li>
        </ul>

        <h2>If you&rsquo;re a brand</h2>
        <ul>
          <li>Brand accounts are created by BCM directly; there&rsquo;s no self-signup.</li>
          <li>You can review the creators shortlisted for your own briefs, and accept or reject each one — you never see another brand&rsquo;s briefs, creators, or campaign data.</li>
          <li>Commercials, MOUs, shipping, and script/video review for your campaigns are coordinated through BCM, not directly with individual creators.</li>
          <li>You can deactivate your own account at any time from Settings.</li>
        </ul>

        <h2>What&rsquo;s not allowed</h2>
        <ul>
          <li>Misrepresenting who you are, your follower counts, or your past work.</li>
          <li>Submitting content you don&rsquo;t have the rights to.</li>
          <li>Attempting to access another creator&rsquo;s or brand&rsquo;s account or data.</li>
          <li>Using the platform, or any part of it, for anything unlawful.</li>
        </ul>
        <p>Violating any of this can result in an application being rejected or an account being deactivated.</p>

        <h2>Content and rights</h2>
        <p>
          Scripts shared with a creator are written by BCM for that specific campaign. Video a creator submits
          against that script is the creator&rsquo;s own production; once approved and paid for, usage rights
          for that video are governed by the commercial terms agreed for that specific campaign, which are
          communicated directly, not fixed globally by these terms.
        </p>

        <h2>No warranty, limited liability</h2>
        <p>
          This platform is provided as-is. BCM doesn&rsquo;t guarantee that briefs matching a given creator will
          always be available, or that a given campaign will proceed as scheduled. To the extent permitted by
          law, BCM&rsquo;s liability in connection with your use of this platform is limited to direct damages
          arising from BCM&rsquo;s own breach of these terms.
        </p>

        <h2>Changes</h2>
        <p>
          These terms may be updated as the platform changes. The date at the top of this page reflects the
          most recent update; continuing to use the platform after a change means you accept the updated terms.
        </p>

        <h2>Governing law</h2>
        <p>These terms are governed by the laws of India. Any dispute is subject to the jurisdiction of the courts of Gujarat/Maharashtra, India.</p>

        <h2>Contact</h2>
        <p>
          Questions about these terms: <a href={`mailto:${EMAIL}`}>{EMAIL}</a>. See also our{' '}
          <Link href={ROUTES.privacy}>Privacy Policy</Link>.
        </p>
      </div>
    </div>
  );
}
