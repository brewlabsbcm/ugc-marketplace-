import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/shared/LegalPage.module.css';

export const metadata = { title: 'Privacy Policy · blackcoffee. UGC' };

const EMAIL = 'brew@blackcoffee.media';

export default function PrivacyPolicyPage() {
  return (
    <div className={styles.page}>
      <div className={styles.top}>
        <Link href={ROUTES.home} className={styles.brand}>
          blackcoffee<span>.</span>
        </Link>
      </div>

      <div className={styles.body}>
        <h1 className={styles.title}>Privacy Policy</h1>
        <p className={styles.updated}>Last updated 15 September 2026</p>

        <div className={styles.notice}>
          <p>
            This describes what blackcoffee. UGC actually collects and does with it today, written to match the
            real product rather than a generic template. It has not been reviewed by a lawyer. Before this
            platform takes real creator or brand data at scale, have it checked against applicable data
            protection law (in particular India&rsquo;s DPDP Act, 2023) by someone qualified to sign off on it.
          </p>
        </div>

        <h2>Who this is</h2>
        <p>
          blackcoffee. UGC is operated by BlackCoffee Media LLP (&ldquo;BCM,&rdquo; &ldquo;we&rdquo;), a creator
          network connecting content creators with brands for user-generated-content campaigns. This policy
          covers the creators who apply to the roster, the brands whose campaigns run through it, and the admins
          who operate it.
        </p>

        <h2>What we collect</h2>
        <p>
          <strong>From creators, at application:</strong> full name, city, phone number, email address, gender
          and age group, who referred you (all optional except name/city/phone/email), your content
          category/niche, content styles, languages you shoot in, equipment you own, your preferred turnaround
          time, your social media handles and follower counts (Instagram is required, others optional), and up
          to three portfolio links.
        </p>
        <p>
          <strong>From creators, after approval:</strong> a bio and availability note you write yourself in your
          profile, and whatever you submit as video deliverables (links to hosted video, not files uploaded to
          this platform — see &ldquo;Video and script content&rdquo; below).
        </p>
        <p>
          <strong>From brands:</strong> a company name, contact email, and contact phone number. Brand accounts
          are created by BCM directly, not self-registered.
        </p>
        <p>
          <strong>We do not currently collect</strong> any banking details, PAN numbers, or other payout
          information through this platform — that was part of an earlier design and was removed before launch.
          If a payout-collection feature is reintroduced later, this policy will be updated before it goes live.
        </p>
        <p>
          <strong>Account credentials:</strong> passwords are handled by our authentication provider (Supabase
          Auth) and stored as salted hashes; nothing in this application ever sees or logs a plaintext password.
        </p>
        <p>
          <strong>What we don&rsquo;t collect:</strong> this product has no analytics, advertising, or tracking
          scripts of any kind — confirmed directly against the codebase, not assumed. The only cookies set are
          functional session cookies that keep you logged in.
        </p>

        <h2>How it&rsquo;s used</h2>
        <ul>
          <li>To review and decide on creator applications.</li>
          <li>To match approved creators to brand briefs that fit their category, language, and format.</li>
          <li>To let a brand review the creators shortlisted for their own briefs.</li>
          <li>To run the campaign itself — sharing a script, reviewing submitted video, recording commercials/MOU/shipping status, and processing payment once a campaign completes.</li>
          <li>To contact you about your application or an active campaign.</li>
        </ul>

        <h2>Who sees what</h2>
        <p>
          <strong>Brands</strong> reviewing their own shortlist see a creator&rsquo;s name, category, content
          styles, languages, rate band, Instagram handle, and portfolio links — never a creator&rsquo;s phone
          number, email, gender, age group, or who referred them. That data stays between the creator and BCM.
          A brand never sees another brand&rsquo;s briefs, creators, or campaign data.
        </p>
        <p>
          <strong>Admin</strong> (a small, named set of BlackCoffee Media staff — not a general support team) can
          see full applications and campaign detail in order to run the roster. Admin cannot see the payout
          details we no longer collect, for the simple reason they don&rsquo;t exist in the system.
        </p>
        <p>
          <strong>We do not sell personal data</strong>, and we do not share it with third parties for their own
          marketing purposes.
        </p>

        <h2>Where it&rsquo;s stored</h2>
        <p>
          Application data lives in a Supabase-hosted database, protected by row-level security rules enforced
          at the database itself (not just in the app) — a creator&rsquo;s own session literally cannot query
          another creator&rsquo;s row, and a brand&rsquo;s session cannot query another brand&rsquo;s data. The
          application itself runs on Vercel. Both are our data processors for the purpose of operating this
          product; neither is given access beyond what&rsquo;s needed to host it.
        </p>

        <h2>Video and script content</h2>
        <p>
          This platform does not host video files. A creator submits a link to video hosted elsewhere (e.g.
          Google Drive, an unlisted YouTube upload); a script BCM shares with a creator is plain text. Whatever
          privacy settings you use on the hosting service you link to are yours to manage — a private/unlisted
          link shared here is only as private as you&rsquo;ve made it there.
        </p>

        <h2>Your account, and your choices</h2>
        <p>
          Both creators and brands can deactivate their own account at any time from Settings. Deactivating
          signs you out and ends your access immediately. It does not automatically delete your data — if you
          want your data removed entirely rather than just deactivated, email us (below) and we&rsquo;ll handle
          it directly; there is no self-service &ldquo;delete everything&rdquo; button yet.
        </p>
        <p>
          Data for an active account is kept for as long as the account exists or as needed for an active
          campaign relationship. Deactivated accounts&rsquo; data is retained, not auto-purged, unless you
          separately ask for deletion.
        </p>

        <h2>Contact</h2>
        <p>
          Questions about this policy, or a request to access or delete your data:{' '}
          <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
        </p>

        <h2>Changes</h2>
        <p>
          If what this platform collects or does with it changes, this page will be updated and the date at the
          top will change with it.
        </p>
      </div>
    </div>
  );
}
