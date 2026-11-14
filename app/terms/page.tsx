import Link from 'next/link';
import LegalFrame from '@/components/shared/LegalFrame';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/shared/LegalPage.module.css';

export const metadata = { title: 'Terms of use · blackcoffee network' };

const EMAIL = 'sid@blackcoffee.media';
const LLPIN = 'AAT-1710';
const ADDRESS =
  'Blackcoffee Media LLP, 2nd Floor, Plot 264-265, WeWork Vaswani Chambers, Dr Annie Besant Road, Shivaji Nagar, Worli, Mumbai, Maharashtra 400030, India';

const CONTENTS = [
  '1. Agreement',
  '2. Definitions',
  '3. Eligibility',
  '4. Accounts and approval',
  '5. BCM’s role',
  '6. Mandates and workflow',
  '7. Payments and taxes',
  '8. Intellectual property',
  '9. Your obligations',
  '10. Prohibited conduct',
  '11. Third-party platforms',
  '12. Confidentiality',
  '13. Disclaimers',
  '14. Limitation of liability',
  '15. Indemnity',
  '16. Disputes between Users',
  '17. Suspension and termination',
  '18. Changes',
  '19. Governing law and jurisdiction',
  '20. Grievance Officer and notices',
  '21. General',
];

export default function TermsPage() {
  return (
    <LegalFrame
      title="Terms of use"
      updated="Effective date: 1 October 2026 · Last updated: 1 October 2026"
      contents={CONTENTS}
    >

        <h2 id="s1">1. Agreement</h2>
        <p>
          These Terms of Use (&ldquo;Terms&rdquo;) form a binding agreement between you and Blackcoffee Media LLP,
          a limited liability partnership registered in India (LLPIN: {LLPIN}) with its office at {ADDRESS}{' '}
          (&ldquo;BCM,&rdquo; &ldquo;we,&rdquo; &ldquo;us&rdquo; or &ldquo;our&rdquo;). They govern your access to
          and use of Blackcoffee Creator Network at ugc.blackcoffee.media and all related services (the
          &ldquo;Platform&rdquo;).
        </p>
        <p>
          By creating an account or using the Platform, you agree to these Terms and our{' '}
          <Link href={ROUTES.privacy}>Privacy Policy</Link>. If you use the Platform on behalf of a company or
          other entity, you confirm that you are authorised to bind that entity, and &ldquo;you&rdquo; includes
          that entity. If you do not agree, do not use the Platform.
        </p>
        <p>
          This document is an electronic record under the Information Technology Act, 2000 and does not require a
          physical or digital signature.
        </p>

        <h2 id="s2">2. Definitions</h2>
        <ul>
          <li>
            <strong>&ldquo;Brand&rdquo;</strong> means a business or individual approved by BCM to post Mandates
            on the Platform.
          </li>
          <li>
            <strong>&ldquo;Creator&rdquo;</strong> means an individual approved by BCM to offer content creation
            services on the Platform.
          </li>
          <li>
            <strong>&ldquo;User&rdquo;</strong> means any Brand, Creator or visitor using the Platform.
          </li>
          <li>
            <strong>&ldquo;Mandate&rdquo;</strong> means a brief posted by a Brand describing the content,
            deliverables, timelines, compensation and usage terms it requires.
          </li>
          <li>
            <strong>&ldquo;Deliverables&rdquo;</strong> or <strong>&ldquo;Content&rdquo;</strong> means the
            photos, videos, captions, scripts and other materials a Creator produces for a Mandate.
          </li>
          <li>
            <strong>&ldquo;Brand Agreement&rdquo;</strong> means the agreement formed between a Brand and a
            Creator when a Creator is selected for a Mandate, as described in Section 6.
          </li>
        </ul>

        <h2 id="s3">3. Eligibility</h2>
        <p>
          You may use the Platform only if you are at least 18 years old and legally capable of entering into a
          binding contract under the Indian Contract Act, 1872 and the laws of your country of residence. Brands
          must be lawfully registered businesses or sole proprietors. You must not use the Platform if you are
          barred from doing so under any applicable law or if BCM has previously suspended or terminated your
          account.
        </p>

        <h2 id="s4">4. Accounts and approval</h2>
        <ul>
          <li>
            All Creator and Brand applications are reviewed by BCM. We may approve, reject, suspend or remove any
            account at our sole discretion, with or without giving reasons.
          </li>
          <li>
            Approval of a User is not an endorsement or guarantee of that User&rsquo;s identity, quality, conduct
            or creditworthiness.
          </li>
          <li>
            You must provide accurate, current and complete information, including verification and business
            details, and keep it updated.
          </li>
          <li>Each Creator may hold only one account. Accounts are personal and may not be sold, transferred or shared.</li>
          <li>
            You are responsible for keeping your login credentials confidential and for all activity under your
            account. Notify us immediately at <a href={`mailto:${EMAIL}`}>{EMAIL}</a> of any unauthorised use.
          </li>
        </ul>

        <h2 id="s5">5. BCM&rsquo;s role</h2>
        <p>
          BCM provides the Platform as a technology service that helps Brands and Creators discover each other and
          manage Mandates. BCM is an intermediary within the meaning of Section 79 of the Information Technology
          Act, 2000.
        </p>
        <ul>
          <li>Unless Section 5.1 applies, BCM is not a party to any Brand Agreement and is not responsible for its performance.</li>
          <li>
            Creators are independent contractors of the Brands they work with. Nothing in these Terms creates any
            employment, agency, partnership or joint venture between BCM and any User.
          </li>
          <li>
            BCM does not guarantee that any Creator will receive Mandates, that any Brand will find suitable
            Creators, or any particular results, reach, engagement or sales from Content.
          </li>
        </ul>

        <h3>5.1 Mandates posted by BCM</h3>
        <p>
          BCM may post Mandates on behalf of its own agency clients. Such Mandates will be identified on the
          Platform. The terms of engagement for those Mandates, including who pays the Creator, will be set out
          in the Mandate or in a separate written agreement.
        </p>

        <h2 id="s6">6. Mandates and workflow</h2>
        <ul>
          <li>
            Brands must describe each Mandate accurately, including deliverables, format, timelines, compensation,
            content usage rights and any exclusivity.
          </li>
          <li>Creators may apply to Mandates they are eligible for. The Brand decides which Creators to select.</li>
          <li>
            When a Brand selects a Creator and the Creator accepts, a Brand Agreement is formed between them on
            the terms of the Mandate and these Terms. If the Mandate and these Terms conflict, the Mandate
            prevails between the Brand and the Creator, except for Sections 8.3, 13 to 16 and 19, which always
            apply.
          </li>
          <li>
            Creators must submit Deliverables through the Platform by the agreed deadlines. Brands must review
            submissions and approve or request revisions within a reasonable time. The number of revision rounds
            is as stated in the Mandate.
          </li>
          <li>
            Any cancellation, rejection or change to an accepted Mandate must be agreed between the Brand and the
            Creator. Repeated cancellations or no-shows may lead to suspension.
          </li>
        </ul>

        <h2 id="s7">7. Payments and taxes</h2>
        <p>
          The Platform does not currently process payments. Compensation for Mandates is agreed on the Platform
          and paid directly by the Brand to the Creator outside the Platform, unless Section 5.1 applies.
        </p>
        <ul>
          <li>BCM is not responsible for any non-payment, late payment, invoicing, refunds or chargebacks between Users.</li>
          <li>
            Each User is responsible for its own taxes, including GST, income tax and tax deducted at source, and
            for issuing and receiving valid invoices.
          </li>
          <li>
            BCM may introduce paid features or on-Platform payments in future. We will give you advance notice
            and any additional terms before they apply to you.
          </li>
        </ul>

        <h2 id="s8">8. Intellectual property</h2>
        <h3>8.1 The Platform</h3>
        <p>
          The Platform, including its software, design, text, graphics, logos and the &ldquo;Blackcoffee&rdquo;
          name and marks, is owned by or licensed to BCM and protected by intellectual property laws. You receive
          a limited, non-exclusive, non-transferable, revocable right to use the Platform for its intended purpose
          under these Terms. No other rights are granted.
        </p>

        <h3>8.2 Ownership of Content</h3>
        <p>
          Unless the Mandate expressly states otherwise, on the Brand&rsquo;s approval of the Deliverables, the
          Creator assigns to the Brand all right, title and interest, including all copyright and other
          intellectual property rights, in the Content, for the full term of those rights, throughout the world,
          in all media and formats now known or developed later. The Creator will sign any document reasonably
          required to record this assignment.
        </p>
        <p>
          To the extent permitted by law, the Creator agrees not to assert any moral rights in the Content against
          the Brand, its licensees or BCM, including in relation to edits, adaptations and use without
          attribution.
        </p>
        <p>
          The Creator grants the Brand a licence to use the Creator&rsquo;s name, likeness, voice, image and
          social media handles as they appear in or are associated with the Content, for the purposes and
          duration stated in the Mandate. If the Mandate does not state a duration, this licence is perpetual and
          limited to use in connection with the Content.
        </p>

        <h3>8.3 BCM&rsquo;s promotional rights</h3>
        <p>
          Each Brand and Creator grants BCM a non-exclusive, worldwide, perpetual, irrevocable, royalty-free
          licence to use, reproduce, display, publish, adapt for format and distribute the Content, the
          Brand&rsquo;s names and logos, and the Creator&rsquo;s name, likeness and handles as featured in the
          Content, for BCM&rsquo;s own promotional purposes. These include the Platform, BCM&rsquo;s websites,
          case studies, credentials, pitch materials, social media and award entries.
        </p>
        <p>
          BCM will not publish Content before the Brand has made it public, and will not disclose information
          identified in writing as confidential, unless the Brand agrees.
        </p>

        <h3>8.4 Profile and Platform content</h3>
        <p>
          You retain ownership of the content you upload to your profile, such as portfolio samples and brand
          assets. You grant BCM a non-exclusive, worldwide, royalty-free licence to host, store, display and
          reproduce that content to operate, improve and promote the Platform, for as long as it remains on the
          Platform and for a reasonable period afterwards.
        </p>

        <h3>8.5 Feedback</h3>
        <p>If you give us suggestions or feedback about the Platform, we may use them freely without any obligation to you.</p>

        <h2 id="s9">9. Your obligations</h2>
        <p>
          <strong>Creators warrant that:</strong>
        </p>
        <ul>
          <li>
            all Content is original to them or properly licensed, and does not infringe any third party&rsquo;s
            intellectual property, privacy or publicity rights;
          </li>
          <li>
            they have obtained written consent or releases from every identifiable person, and any required
            permissions for locations, music and other third-party material, appearing in the Content;
          </li>
          <li>
            their follower, engagement and audience data is genuine and has not been inflated through bots,
            purchased followers, engagement pods or similar means; and
          </li>
          <li>
            they will comply with all applicable advertising and endorsement disclosure laws and codes, including
            the ASCI guidelines, the Consumer Protection Act, 2019 and related guidelines in India, and equivalent
            rules in other countries such as the US FTC Endorsement Guides.
          </li>
        </ul>
        <p>
          <strong>Brands warrant that:</strong>
        </p>
        <ul>
          <li>
            Mandates, products and claims they ask Creators to make are lawful, accurate and not misleading, and
            that they hold the rights to any brand assets they provide;
          </li>
          <li>they will pay Creators the agreed compensation on time; and</li>
          <li>
            they will use Creator personal data received through the Platform only for the relevant Mandate and
            in compliance with applicable data protection laws.
          </li>
        </ul>

        <h2 id="s10">10. Prohibited conduct</h2>
        <p>You must not, and must not allow anyone else to:</p>
        <ul>
          <li>provide false information, impersonate any person or entity, or misrepresent your affiliation;</li>
          <li>
            upload or share content that is unlawful, obscene, defamatory, harassing, hateful, invasive of
            privacy, harmful to children, infringing, misleading, or that threatens the unity, integrity,
            security or sovereignty of India or public order;
          </li>
          <li>harass, abuse, threaten or discriminate against any User;</li>
          <li>use the Platform to send spam or unsolicited promotions, or contact Users for purposes unrelated to Mandates;</li>
          <li>scrape, crawl or extract data from the Platform, or copy Creator or Brand data for use outside the Platform;</li>
          <li>
            introduce malware, interfere with the Platform&rsquo;s operation or security, or attempt to access
            accounts or systems without authorisation;
          </li>
          <li>reverse engineer, decompile or copy any part of the Platform; or</li>
          <li>use the Platform in breach of any applicable law.</li>
        </ul>
        <p>
          BCM may remove any content and suspend or terminate any account that it reasonably believes breaches
          these Terms, without prior notice. We will act on notices from courts and government authorities as
          required by law.
        </p>

        <h2 id="s11">11. Third-party platforms</h2>
        <p>
          The Platform integrates with third-party services such as Instagram and YouTube. Your use of those
          services is governed by their own terms, including the{' '}
          <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">
            YouTube Terms of Service
          </a>
          . BCM is not responsible for third-party services, their availability, or changes to their APIs that
          affect the Platform.
        </p>

        <h2 id="s12">12. Confidentiality</h2>
        <p>
          Mandate briefs, unreleased products, campaign plans, pricing and other non-public information shared on
          the Platform are confidential. You must use them only for the relevant Mandate and must not disclose
          them to anyone else without the owner&rsquo;s written consent, except as required by law.
        </p>

        <h2 id="s13">13. Disclaimers</h2>
        <p>
          The Platform is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis. To the maximum
          extent permitted by law, BCM disclaims all warranties, express or implied, including warranties of
          merchantability, fitness for a particular purpose, non-infringement, and that the Platform will be
          uninterrupted, secure or error-free. BCM does not verify and is not responsible for the accuracy of User
          profiles, social media metrics, Mandates or Content.
        </p>

        <h2 id="s14">14. Limitation of liability</h2>
        <p>To the maximum extent permitted by law:</p>
        <ul>
          <li>
            BCM will not be liable for any indirect, incidental, special, consequential or punitive damages, or
            for any loss of profits, revenue, data, goodwill or business opportunity, arising from or related to
            the Platform, any Brand Agreement or any Content;
          </li>
          <li>BCM will not be liable for the acts, omissions, Content or payment obligations of any User; and</li>
          <li>
            BCM&rsquo;s total aggregate liability to you for all claims relating to the Platform or these Terms
            will not exceed the greater of the amount you paid BCM for use of the Platform in the 12 months
            before the claim and INR 10,000.
          </li>
        </ul>

        <h2 id="s15">15. Indemnity</h2>
        <p>
          You will indemnify and hold harmless BCM and its partners, employees and agents from any claims, losses,
          liabilities, damages, costs and expenses (including reasonable legal fees) arising from your use of the
          Platform, your Content or Mandates, your breach of these Terms or any Brand Agreement, or your violation
          of any law or third-party right.
        </p>

        <h2 id="s16">16. Disputes between Users</h2>
        <p>
          Disputes relating to a Brand Agreement, including disputes over quality, payment, deadlines or usage,
          must be resolved directly between the Brand and the Creator. BCM may, at its discretion, help facilitate
          a resolution, but has no obligation to do so. To the extent permitted by law, you release BCM from all
          claims arising from disputes with other Users.
        </p>

        <h2 id="s17">17. Suspension and termination</h2>
        <p>
          You may close your account at any time by writing to <a href={`mailto:${EMAIL}`}>{EMAIL}</a>. BCM may
          suspend or terminate your account or access to the Platform at any time, including if you breach these
          Terms, if required by law, or if we discontinue the Platform. Termination does not affect obligations
          under Brand Agreements already formed. Sections 8, 12 to 16, 19 and 21 survive termination.
        </p>

        <h2 id="s18">18. Changes</h2>
        <p>
          We may change the Platform or these Terms at any time. We will post updated Terms on the Platform with
          a revised &ldquo;Last updated&rdquo; date and notify you of material changes by email or through the
          Platform. Your continued use after changes take effect means you accept them.
        </p>

        <h2 id="s19">19. Governing law and jurisdiction</h2>
        <p>
          These Terms are governed by the laws of India. Subject to any mandatory law that applies to you, the
          courts at Mumbai, Maharashtra have exclusive jurisdiction over any dispute arising from or relating to
          these Terms or the Platform.
        </p>

        <h2 id="s20">20. Grievance Officer and notices</h2>
        <p>
          In accordance with the Information Technology Act, 2000 and the rules made under it, complaints about
          content or use of the Platform may be sent to our Grievance Officer:
        </p>
        <p>
          Siddarth Padmanabhan
          <br />
          Email: <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
          <br />
          Address: {ADDRESS}
        </p>
        <p>
          We will acknowledge complaints within 24 hours and aim to resolve them within 15 days of receipt. We may
          send notices to you at the email address linked to your account.
        </p>

        <h2 id="s21">21. General</h2>
        <ul>
          <li>
            <strong>Entire agreement:</strong> these Terms, the Privacy Policy and any Mandate-specific terms form
            the entire agreement between you and BCM about the Platform.
          </li>
          <li>
            <strong>Severability:</strong> if any provision is found invalid, the rest remain in force.
          </li>
          <li>
            <strong>No waiver:</strong> failure to enforce a right is not a waiver of it.
          </li>
          <li>
            <strong>Assignment:</strong> you may not assign these Terms without our written consent. BCM may
            assign them to an affiliate or successor.
          </li>
          <li>
            <strong>Force majeure:</strong> BCM is not liable for delays or failures caused by events beyond its
            reasonable control.
          </li>
          <li>
            <strong>Language:</strong> these Terms are written in English. Any translation is for convenience
            only.
          </li>
        </ul>
    </LegalFrame>
  );
}
