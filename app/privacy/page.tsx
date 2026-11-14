import Link from 'next/link';
import LegalFrame from '@/components/shared/LegalFrame';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/shared/LegalPage.module.css';

export const metadata = { title: 'Privacy policy · blackcoffee network' };

const EMAIL = 'sid@blackcoffee.media';
const LLPIN = 'AAT-1710';
const ADDRESS =
  'Blackcoffee Media LLP, 2nd Floor, Plot 264-265, WeWork Vaswani Chambers, Dr Annie Besant Road, Shivaji Nagar, Worli, Mumbai, Maharashtra 400030, India';

const USE_ROWS: { purpose: string; data: string; basis: string }[] = [
  {
    purpose: 'Creating and managing your account',
    data: 'Identity, contact, profile details',
    basis: 'Performance of our agreement with you; legitimate use under DPDP Act',
  },
  {
    purpose: 'Vetting and verifying Creators and Brands before approval',
    data: 'Identity, verification, business and social data',
    basis: 'Legitimate interests; legal obligation; consent',
  },
  {
    purpose: 'Matching Creators with Mandates and displaying profiles to approved Brands',
    data: 'Profile, social and performance data',
    basis: 'Performance of our agreement; consent',
  },
  {
    purpose: 'Running Mandate workflows: briefs, applications, submissions, revisions and approvals',
    data: 'Mandate data, messages, files',
    basis: 'Performance of our agreement',
  },
  {
    purpose: 'Enabling Brands to pay Creators directly and meeting tax requirements',
    data: 'Payment and tax details',
    basis: 'Consent; legal obligation',
  },
  {
    purpose: "Considering Creators for campaigns that BCM runs for its own clients outside the Platform",
    data: 'Profile, social and performance data',
    basis: 'Consent',
  },
  {
    purpose: 'Sending opportunities, newsletters and marketing from BCM',
    data: 'Contact details, preferences',
    basis: 'Consent (you can opt out at any time)',
  },
  {
    purpose: "Showcasing Mandate content in BCM promotional material, as set out in the Terms of Use",
    data: 'Content, name, likeness, handle',
    basis: 'Contract (licence under Terms of Use)',
  },
  {
    purpose: 'Security, fraud prevention and detecting fake engagement',
    data: 'Usage, device, social data',
    basis: 'Legitimate interests; legal obligation',
  },
  {
    purpose: 'Analytics, advertising and improving the Platform',
    data: 'Usage and cookie data',
    basis: 'Consent for non-essential cookies; legitimate interests',
  },
  {
    purpose: 'Complying with law, responding to lawful requests and enforcing our terms',
    data: 'Any relevant data',
    basis: 'Legal obligation; legitimate interests',
  },
];

const CONTENTS = [
  '1. Who we are',
  '2. Your consent',
  '3. Information we collect',
  '4. How we use your information',
  '5. How we share your information',
  '6. Cookies and similar technologies',
  '7. International data transfers',
  '8. How long we keep your information',
  '9. Security',
  '10. Your rights',
  '11. Age restriction',
  '12. Third-party links and services',
  '13. Changes to this policy',
  '14. Grievance Officer and contact',
];

export default function PrivacyPolicyPage() {
  return (
    <LegalFrame
      title="Privacy policy"
      updated="Effective date: 1 October 2026 · Last updated: 1 October 2026"
      contents={CONTENTS}
    >

        <h2 id="s1">1. Who we are</h2>
        <p>
          Blackcoffee Creator Network (the &ldquo;Platform&rdquo;) is owned and operated by Blackcoffee Media LLP,
          a limited liability partnership registered in India (LLPIN: {LLPIN}) with its office at {ADDRESS}{' '}
          (&ldquo;BCM,&rdquo; &ldquo;we,&rdquo; &ldquo;us&rdquo; or &ldquo;our&rdquo;). The Platform is available
          at ugc.blackcoffee.media and connects content creators (&ldquo;Creators&rdquo;) with brands and
          businesses (&ldquo;Brands&rdquo;) for user-generated content engagements (&ldquo;Mandates&rdquo;).
        </p>
        <p>
          For the purposes of the Digital Personal Data Protection Act, 2023 (&ldquo;DPDP Act&rdquo;), BCM is the
          Data Fiduciary. For the purposes of the EU and UK General Data Protection Regulation
          (&ldquo;GDPR&rdquo;), BCM is the controller of your personal data.
        </p>
        <p>
          This Privacy Policy explains what personal data we collect, why we collect it, how we use and share it,
          and the rights you have. It applies to visitors to the Platform, Creators, and Brands and their
          authorised representatives (together, &ldquo;you&rdquo;). It should be read together with our{' '}
          <Link href={ROUTES.terms}>Terms of Use</Link>.
        </p>

        <h2 id="s2">2. Your consent</h2>
        <p>
          By creating an account or using the Platform, you confirm that you have read this Privacy Policy. Where
          we rely on your consent, we will ask for it through a clear notice and affirmative action (for example,
          a checkbox at sign-up or a cookie banner). You may withdraw consent at any time as described in Section
          10. Withdrawal does not affect processing that took place before it.
        </p>

        <h2 id="s3">3. Information we collect</h2>
        <h3>3.1 Information you give us</h3>
        <p>
          <strong>Creators:</strong>
        </p>
        <ul>
          <li>
            Identity and contact details: full name, display name, email address, phone number, date of birth
            (for age verification), city and country, and profile photograph.
          </li>
          <li>
            Profile details: bio, content categories and niches, languages, gender (optional), portfolio samples,
            rate cards and past brand collaborations.
          </li>
          <li>Social media details: handles and profile URLs for Instagram, YouTube and other platforms you list.</li>
          <li>
            Verification and tax details: PAN, GSTIN (where applicable), and a government-issued ID for identity
            verification. Where you provide Aadhaar, we only accept a masked version showing the last four
            digits.
          </li>
          <li>
            Payment details: bank account number, IFSC, account holder name and UPI ID, collected so that Brands
            can pay you directly for Mandates and for tax compliance.
          </li>
        </ul>
        <p>
          <strong>Brands:</strong>
        </p>
        <ul>
          <li>Business details: legal entity name, brand names, PAN, GSTIN, CIN or LLPIN, registered address, website and industry.</li>
          <li>
            Representative details: names, designations, business email addresses and phone numbers of the
            people who use the Platform on the Brand&rsquo;s behalf.
          </li>
          <li>Mandate details: briefs, deliverables, timelines, budgets, target audience descriptions, product information and usage terms.</li>
        </ul>
        <p>
          <strong>All users:</strong> messages and files exchanged on the Platform, feedback, support requests,
          survey responses and any other information you choose to submit.
        </p>

        <h3>3.2 Information from connected social media accounts</h3>
        <p>
          If a Creator connects a social media account (such as Instagram or YouTube) through the official API of
          that platform, we collect profile information, follower and subscriber counts, engagement metrics,
          aggregated audience demographics, and metadata and performance data for published content. We only
          access what you authorise on the connection screen.
        </p>
        <p>
          You can disconnect at any time: on Instagram, open Settings, then Website permissions, then Apps and
          websites, and remove blackcoffee network. When you do, or when you ask Instagram to delete your data, we
          delete everything we hold from that account straight away. See{' '}
          <Link href="/instagram-data-deletion">Instagram data deletion</Link>.
        </p>
        <p>
          Our use of YouTube data is governed by the{' '}
          <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">
            YouTube Terms of Service
          </a>{' '}
          and the{' '}
          <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">
            Google Privacy Policy
          </a>
          . You can revoke our access to your Google account at any time at{' '}
          <a href="https://security.google.com/settings/security/permissions" target="_blank" rel="noopener noreferrer">
            security.google.com/settings/security/permissions
          </a>
          . You can also disconnect any account from your Platform settings.
        </p>

        <h3>3.3 Information we collect automatically</h3>
        <p>
          When you use the Platform we collect device and usage data, including IP address, browser type,
          operating system, device identifiers, pages viewed, referring URLs, date and time of access,
          approximate location derived from IP address, and cookie and pixel identifiers. See Section 6 for
          details on cookies.
        </p>

        <h3>3.4 Information from third parties</h3>
        <p>
          We may receive information about you from publicly available social media profiles, identity and
          business verification providers, analytics and advertising partners, and people who refer you to the
          Platform.
        </p>

        <h2 id="s4">4. How we use your information</h2>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Purpose</th>
                <th>Data used</th>
                <th>Basis</th>
              </tr>
            </thead>
            <tbody>
              {USE_ROWS.map((row) => (
                <tr key={row.purpose}>
                  <td>{row.purpose}</td>
                  <td>{row.data}</td>
                  <td>{row.basis}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          We do not use your personal data for automated decisions that produce legal or similarly significant
          effects on you. Our vetting decisions involve human review.
        </p>

        <h2 id="s5">5. How we share your information</h2>
        <ul>
          <li>
            <strong>With other users.</strong> Approved Brands can view Creator profiles, social data and
            performance metrics. When a Brand selects a Creator for a Mandate, the Brand receives the contact,
            tax and payment details reasonably needed to engage and pay that Creator. Creators can view Brand and
            Mandate details for Mandates they are eligible for.
          </li>
          <li>
            <strong>With BCM&rsquo;s clients.</strong> Where you have consented, we may share Creator profiles
            with BCM&rsquo;s agency clients for campaigns run outside the Platform.
          </li>
          <li>
            <strong>With service providers.</strong> We use vendors for hosting, cloud storage, email, CRM,
            analytics, identity verification and customer support. They process data on our instructions and
            under contractual confidentiality and security obligations.
          </li>
          <li>
            <strong>With advertising and analytics partners</strong>, through cookies and pixels, as described in
            Section 6.
          </li>
          <li>
            <strong>For legal reasons.</strong> We may disclose information to comply with law, court orders or
            requests from government authorities, or to protect the rights, property or safety of BCM, our users
            or the public.
          </li>
          <li>
            <strong>In a business transfer.</strong> If BCM is involved in a merger, acquisition, restructuring
            or sale of assets, personal data may be transferred to the successor, subject to this Privacy Policy.
          </li>
        </ul>
        <p>
          Brands that receive Creator personal data are independently responsible for handling it lawfully and
          only for the relevant Mandate.
        </p>
        <p>
          We do not sell personal data for money. Our use of advertising cookies and pixels may be treated as
          &ldquo;sharing&rdquo; or &ldquo;selling&rdquo; under certain US state privacy laws. You can opt out as
          described in Sections 6 and 10.
        </p>

        <h2 id="s6">6. Cookies and similar technologies</h2>
        <p>We use cookies, pixels and similar technologies in the following categories:</p>
        <ul>
          <li>
            <strong>Strictly necessary:</strong> required for login, security and core Platform functions. These
            cannot be switched off.
          </li>
          <li>
            <strong>Functional:</strong> remember your preferences and settings.
          </li>
          <li>
            <strong>Analytics:</strong> help us understand how the Platform is used (for example, Google
            Analytics).
          </li>
          <li>
            <strong>Advertising:</strong> measure and improve our marketing (for example, Meta Pixel and LinkedIn
            Insight Tag).
          </li>
        </ul>
        <p>
          Where required by law, we ask for your consent before setting non-essential cookies. You can change
          your choices through our cookie settings or your browser. We honour Global Privacy Control signals
          where required by law. Blocking some cookies may affect how the Platform works.
        </p>

        <h2 id="s7">7. International data transfers</h2>
        <p>
          The Platform serves users globally. Your data may be stored and processed in India and in other
          countries where we or our service providers operate. When we transfer personal data out of the European
          Economic Area or the UK, we use appropriate safeguards such as the European Commission&rsquo;s Standard
          Contractual Clauses and the UK International Data Transfer Addendum. We will not transfer personal data
          to any country restricted by the Government of India under the DPDP Act.
        </p>

        <h2 id="s8">8. How long we keep your information</h2>
        <ul>
          <li>
            <strong>Account and profile data:</strong> for as long as your account is active, and up to 3 years
            after closure to handle disputes and enforce our terms.
          </li>
          <li>
            <strong>Verification, tax and payment details:</strong> for as long as required under applicable tax,
            accounting and LLP laws, typically up to 8 years.
          </li>
          <li>
            <strong>Connected social media data:</strong> refreshed periodically while connected, and deleted
            within 30 days of disconnection or revocation of access, unless we are legally required to keep it.
          </li>
          <li>
            <strong>Server and security logs:</strong> at least 180 days, as required under Indian cybersecurity
            directions.
          </li>
          <li>
            <strong>Email delivery records and campaign activity history:</strong> email records for 12 months and
            campaign activity for 24 months, then deleted automatically.
          </li>
          <li>
            <strong>Marketing data:</strong> until you withdraw consent or unsubscribe.
          </li>
          <li>
            <strong>Mandate content:</strong> as required under the Terms of Use, including BCM&rsquo;s
            promotional licence.
          </li>
        </ul>
        <p>When data is no longer needed, we delete or anonymise it.</p>

        <h2 id="s9">9. Security</h2>
        <p>
          We use reasonable technical and organisational measures to protect personal data, including encryption
          in transit, access controls, restricted access to verification and payment details, and vendor due
          diligence. No system is completely secure. If a personal data breach occurs, we will notify the Data
          Protection Board of India, relevant supervisory authorities and affected users as required by law.
        </p>

        <h2 id="s10">10. Your rights</h2>
        <p>
          <strong>All users</strong> have the right to:
        </p>
        <ul>
          <li>access a summary of the personal data we process about you and the processing activities;</li>
          <li>correct, complete or update inaccurate or incomplete personal data;</li>
          <li>request erasure of your personal data, subject to legal retention requirements;</li>
          <li>withdraw consent at any time;</li>
          <li>nominate another person to exercise your rights in the event of your death or incapacity; and</li>
          <li>have your grievances addressed by our Grievance Officer.</li>
        </ul>
        <p>
          <strong>Users in the EEA and UK</strong> also have the right to restrict or object to processing, to
          data portability, and to lodge a complaint with your local supervisory authority.
        </p>
        <p>
          <strong>Users in California and other US states</strong> with privacy laws also have the right to know
          what personal data we collect and disclose, to opt out of the &ldquo;sale&rdquo; or &ldquo;sharing&rdquo;
          of personal data and targeted advertising, and not to be discriminated against for exercising these
          rights.
        </p>
        <p>
          To exercise any right, email <a href={`mailto:${EMAIL}`}>{EMAIL}</a>. We may need to verify your
          identity before acting on a request. We respond within the time required by applicable law, generally
          within 30 days. If you withdraw consent or ask us to erase data we need to provide the Platform, we may
          have to close your account.
        </p>

        <h2 id="s11">11. Age restriction</h2>
        <p>
          The Platform is only for people aged 18 and above. We do not knowingly collect personal data from
          anyone under 18. If we learn that we have, we will delete it and close the account.
        </p>

        <h2 id="s12">12. Third-party links and services</h2>
        <p>
          The Platform may link to or integrate with third-party websites and services, including social media
          platforms. Their privacy practices are governed by their own policies, and we are not responsible for
          them.
        </p>

        <h2 id="s13">13. Changes to this policy</h2>
        <p>
          We may update this Privacy Policy from time to time. We will post the updated version on the Platform
          with a revised &ldquo;Last updated&rdquo; date. For material changes, we will notify you by email or
          through the Platform before they take effect.
        </p>

        <h2 id="s14">14. Grievance Officer and contact</h2>
        <p>
          In accordance with the Information Technology Act, 2000, the rules made under it and the DPDP Act, our
          Grievance Officer is:
        </p>
        <p>
          Siddarth Padmanabhan
          <br />
          Email: <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
          <br />
          Address: {ADDRESS}
        </p>
        <p>
          We will acknowledge your grievance within 24 hours and aim to resolve it within 15 days of receipt. If
          you are not satisfied with our response, you may file a complaint with the Data Protection Board of
          India or, if applicable, your local data protection authority.
        </p>
    </LegalFrame>
  );
}
