/**
 * Bump this to force every creator to re-accept — a new acceptance row is
 * required per version (see supabase/migrations/0023). Bumped to 2 when the
 * placeholder text below was replaced with the real Creator Agreement
 * (effective 1 October 2026), since that's a material change anyone who
 * already accepted the placeholder needs to re-accept.
 */
export const CURRENT_AGREEMENT_VERSION = 2;

export const AGREEMENT_EFFECTIVE_DATE = '1 October 2026';

export const LLPIN = 'AAT-1710';

export const BCM_ADDRESS =
  'Blackcoffee Media LLP, 2nd Floor, Plot 264-265, WeWork Vaswani Chambers, Dr Annie Besant Road, Shivaji Nagar, Worli, Mumbai, Maharashtra 400030, India';

export interface AgreementParagraph {
  type: 'p';
  text: string;
}

export interface AgreementList {
  type: 'ul';
  items: string[];
}

export type AgreementBlock = AgreementParagraph | AgreementList;

export interface AgreementSection {
  heading: string;
  blocks: AgreementBlock[];
}

const p = (text: string): AgreementParagraph => ({ type: 'p', text });
const ul = (items: string[]): AgreementList => ({ type: 'ul', items });

/** The un-numbered intro, before "1. Definitions". */
export const AGREEMENT_PREAMBLE: AgreementBlock[] = [
  p(
    `This Creator Agreement (the "Agreement") is between Blackcoffee Media LLP, a limited liability partnership registered in India (LLPIN: ${LLPIN}) with its office at ${BCM_ADDRESS} ("BCM"), and the individual who accepts this Agreement at sign-up on Blackcoffee Creator Network (the "Creator"). BCM and the Creator are each a "Party".`
  ),
  p(
    `The Creator accepts this Agreement by clicking "I Agree" (or a similar button) during sign-up. This Agreement is an electronic record under the Information Technology Act, 2000 and is binding without a physical or digital signature.`
  ),
];

export const AGREEMENT_SECTIONS: AgreementSection[] = [
  {
    heading: '1. Definitions',
    blocks: [
      ul([
        '"Platform" means Blackcoffee Creator Network at ugc.blackcoffee.media, operated by BCM.',
        '"Terms of Use" and "Privacy Policy" mean the Platform’s terms of use and privacy policy, as updated from time to time.',
        '"Brand" means a business approved to post Mandates on the Platform.',
        '"Client" means a customer of BCM for whom BCM commissions content from Creators.',
        '"Platform Mandate" means a Mandate posted by a Brand, where the Brand engages and pays the Creator directly.',
        '"BCM Mandate" means a Mandate posted or offered by BCM on behalf of a Client, where BCM engages and pays the Creator.',
        '"Brief" means the written description of a Mandate, including deliverables, format, deadlines, fee, revision rounds and any Mandate-specific terms.',
        '"Content" means all photos, videos, audio, captions, scripts, raw footage and other materials the Creator produces for a Mandate.',
        '"Fee" means the amount payable to the Creator for a BCM Mandate, as stated in the Brief.',
      ]),
    ],
  },
  {
    heading: '2. Scope',
    blocks: [
      p('This Agreement governs the Creator’s relationship with BCM in three capacities:'),
      ul([
        'Platform participation (Section 5): the Creator’s use of the Platform and participation in Platform Mandates, where BCM acts only as an intermediary.',
        'BCM Mandates (Sections 6 to 8): content the Creator produces for BCM’s Clients, where BCM is the contracting and paying party.',
        'Representation (Section 9): BCM presenting the Creator to Brands and Clients and negotiating opportunities on the Creator’s behalf.',
      ]),
      p('Sections 10 to 20 apply to all three.'),
    ],
  },
  {
    heading: '3. Non-exclusive relationship',
    blocks: [
      p(
        'This Agreement is non-exclusive. The Creator is free to work with other agencies, platforms and brands, subject only to Section 11 (Non-circumvention) and any category exclusivity expressly stated and paid for in a specific Brief.'
      ),
    ],
  },
  {
    heading: '4. Term and termination',
    blocks: [
      ul([
        'This Agreement starts when the Creator accepts it and continues until terminated.',
        'Either Party may terminate this Agreement for any reason by giving 30 days’ written notice to the other (email is sufficient).',
        'BCM may terminate immediately by written notice if the Creator materially breaches this Agreement or the Terms of Use, engages in fraud or fake engagement, or acts in a way that damages the reputation of BCM, a Brand or a Client.',
        'Mandates accepted before the notice of termination must be completed on their original terms, unless BCM agrees otherwise in writing. Fees for approved Content remain payable.',
        'Sections 7.4, 8, 10, 11, 12, 13, 14, 15, 17 and 19 survive termination.',
      ]),
    ],
  },
  {
    heading: '5. Platform participation',
    blocks: [
      ul([
        'The Creator will comply with the Terms of Use and the Privacy Policy, which form part of this Agreement.',
        'The Creator’s account is subject to BCM’s vetting and approval. BCM may approve, reject, suspend or remove the Creator’s profile at its discretion.',
        'The Creator will keep all profile, verification, tax and payment details accurate and up to date.',
        'For Platform Mandates, the agreement for the work is between the Brand and the Creator. BCM is not a party, does not guarantee payment, and is not liable for the Brand’s performance. Section 7 (Delays and no-shows) applies to Platform Mandates only if the Brief says so.',
        'BCM charges the Creator no fee for joining or using the Platform, for Platform Mandates, for BCM Mandates or for representation.',
      ]),
    ],
  },
  {
    heading: '6. BCM Mandates',
    blocks: [
      p('6.1 Offer and acceptance'),
      p(
        'BCM may offer BCM Mandates to the Creator through the Platform or by email. Each offer will include a Brief. The Creator is not obliged to accept any offer. Once the Creator accepts a Brief, the Creator is bound to deliver it on the terms of the Brief and this Agreement.'
      ),
      p('6.2 Delivery and approval'),
      ul([
        'The Creator will deliver all Content by the deadlines in the Brief, in the format and specifications required, and through the Platform or another channel BCM specifies.',
        'BCM and the Client may request revisions. The Creator will make the number of revision rounds stated in the Brief at no extra cost.',
        'If Content does not comply with the Brief, the Creator will fix or reshoot it at the Creator’s own cost, and this does not count as a revision round.',
        'Content is "Approved" when BCM confirms approval in writing or through the Platform.',
      ]),
      p('6.3 Conduct during a Mandate'),
      p(
        'During a BCM Mandate and for a reasonable period after publication, the Creator will not publicly criticise or disparage the Client, its products or the campaign, and will not delete or edit published Content without BCM’s consent unless the Brief allows it.'
      ),
    ],
  },
  {
    heading: '7. Fees, invoicing and deductions',
    blocks: [
      p('7.1 Fees'),
      p(
        'BCM will pay the Creator the Fee stated in the Brief. The Fee covers all work, rights and usage described in this Agreement and the Brief. Expenses are not reimbursed unless BCM approves them in writing in advance.'
      ),
      p('7.2 Invoicing'),
      ul([
        'The Creator may raise an invoice only after the relevant Content is Approved.',
        'Creators registered under GST must submit a valid GST tax invoice. Creators not registered under GST must submit a non-GST invoice together with a declaration of non-registration, in the format BCM provides.',
        'Each invoice must include the Creator’s name, PAN, address, bank details, the Brief reference and the Fee, and any other details required by law.',
      ]),
      p('7.3 Payment'),
      p(
        'BCM will pay each valid invoice within 15 days of receiving it, by bank transfer to the account on the Creator’s profile. BCM will deduct tax at source (TDS) as required under the Income Tax Act, 1961 and will provide TDS certificates as required. BCM may withhold payment for any invoice that is incomplete or incorrect until it is corrected.'
      ),
      p('7.4 Delays and no-shows'),
      p(
        'The Parties agree that late or missed delivery causes BCM loss, including loss of Client revenue and reputation, which is difficult to calculate precisely. The following amounts are a genuine pre-estimate of that loss and not a penalty:'
      ),
      ul([
        'Late delivery: for each day of delay beyond the deadline in the Brief, the Fee is reduced by 10%, for as long as BCM confirms the Content can still be used for the campaign.',
        'Unusable due to delay: if, because of the delay, BCM or the Client reasonably determines the Content can no longer be used (for example, because the campaign or launch date has passed), the delay is treated as a no-show.',
        'No-show: if the Creator fails to deliver the Content, or withdraws from an accepted Mandate, the Creator forfeits 100% of the Fee and must repay any advance received within 15 days.',
      ]),
      p(
        'No reduction applies to delays caused by BCM, the Client (for example, late delivery of products or approvals), or a force majeure event under Section 18, provided the Creator notifies BCM promptly. BCM may deduct these amounts from any Fee payable to the Creator.'
      ),
    ],
  },
  {
    heading: '8. Intellectual property',
    blocks: [
      p('8.1 Client ownership'),
      p(
        'On Approval, the Creator assigns to the Client (or, if the Client directs, to BCM for onward assignment to the Client) all right, title and interest, including all copyright and other intellectual property rights, in the Content. This assignment is perpetual, worldwide, royalty-free and covers all media and formats now known or developed later.'
      ),
      p(
        'Without limitation, the Client may use, edit, adapt, cut down, combine, translate and publish the Content on its own channels and in paid advertising, including boosted posts, paid social, partnership, whitelisted and Spark ads, websites, e-commerce listings, out-of-home, print, television and any other media. Where the Brief requires, the Creator will grant the Client or BCM the platform permissions needed to run partnership or whitelisted ads from the Creator’s handle, for the period stated in the Brief.'
      ),
      p('8.2 Name and likeness'),
      p(
        'The Creator grants the Client a perpetual, worldwide, royalty-free licence to use the Creator’s name, likeness, voice, image and social media handles as they appear in or are associated with the Content, in connection with the Content.'
      ),
      p('8.3 Moral rights'),
      p(
        'To the extent permitted by law, the Creator agrees not to assert any moral rights in the Content against the Client, its licensees or BCM, including in relation to edits and use without attribution.'
      ),
      p('8.4 BCM promotional use'),
      p(
        'The Creator grants BCM a non-exclusive, worldwide, perpetual, royalty-free licence to use the Content and the Creator’s name, likeness and handles as featured in it, for BCM’s own promotional purposes, as set out in the Terms of Use.'
      ),
      p('8.5 Creator portfolio'),
      p(
        'After the Client has published the Content, the Creator may display it in the Creator’s portfolio on a non-commercial basis, unless the Brief states otherwise. The Creator may not license, sell or use the Content for any other purpose.'
      ),
      p('8.6 Platform Mandates'),
      p('For Platform Mandates, ownership of Content is governed by the Terms of Use and the Brief agreed with the Brand.'),
    ],
  },
  {
    heading: '9. Representation',
    blocks: [
      ul([
        'The Creator authorises BCM, on a non-exclusive basis, to present the Creator’s profile, portfolio and metrics to Brands and Clients, and to negotiate opportunities on the Creator’s behalf.',
        'The Creator is not bound by any opportunity BCM negotiates until the Creator accepts it in writing or through the Platform.',
        'BCM does not charge the Creator any commission or fee for representation. The Creator acknowledges that BCM may earn fees or margins from its Clients and Brands for its own services.',
        'BCM does not guarantee any minimum number of opportunities or any level of earnings.',
      ]),
    ],
  },
  {
    heading: '10. Creator warranties',
    blocks: [
      p('The Creator warrants that:'),
      ul([
        'the Creator is at least 18 years old and legally able to enter into this Agreement;',
        'all Content is original or properly licensed, and does not infringe any third party’s intellectual property, privacy or publicity rights;',
        'the Creator has written consent or releases from every identifiable person, and all permissions for locations, music and other third-party material, appearing in the Content;',
        'all follower, engagement and audience data on the Creator’s profile is genuine and not inflated through bots, purchased followers, engagement pods or similar means;',
        'the Creator will follow all applicable advertising disclosure laws and codes, including the ASCI guidelines and the Consumer Protection Act, 2019 and related guidelines in India, and equivalent rules in other countries, such as the US FTC Endorsement Guides; and',
        'the Creator will not make any claim about a product that is not in the Brief or approved by BCM or the Client.',
      ]),
    ],
  },
  {
    heading: '11. Non-circumvention',
    blocks: [
      p(
        'During this Agreement and for 2 years after it ends, the Creator will not, directly or indirectly, solicit, negotiate, accept or perform paid work from any Brand or Client that BCM introduced to the Creator, or for which the Creator completed a BCM Mandate or a Platform Mandate, without going through BCM.'
      ),
      p(
        'This does not apply to (a) relationships the Creator can show existed before BCM’s introduction and disclosed to BCM in writing before accepting the relevant Mandate, or (b) work BCM consents to in writing.'
      ),
      p(
        'The Creator acknowledges that this restriction protects BCM’s business relationships and investment in sourcing Brands and Clients. If the Creator breaches this Section, BCM may seek damages, an account of profits and injunctive relief, in addition to terminating this Agreement.'
      ),
    ],
  },
  {
    heading: '12. Confidentiality',
    blocks: [
      p(
        'The Creator will keep confidential all Briefs, unreleased products, campaign plans, Fees, Client identities (until campaigns are public) and other non-public information received from BCM, Brands or Clients, and will use it only to perform the relevant Mandate. This obligation continues for 3 years after this Agreement ends, and indefinitely for trade secrets.'
      ),
    ],
  },
  {
    heading: '13. Data protection',
    blocks: [
      p(
        'BCM processes the Creator’s personal data as described in the Privacy Policy. By accepting this Agreement, the Creator consents to BCM sharing the Creator’s profile, contact, tax and payment details with Brands and Clients as needed for Mandates and representation. Separate consents for marketing communications can be managed in the Creator’s account settings.'
      ),
    ],
  },
  {
    heading: '14. Indemnity',
    blocks: [
      p(
        'The Creator will indemnify BCM and its Clients from all claims, losses, damages, penalties, costs and expenses (including reasonable legal fees) arising from the Creator’s breach of this Agreement, breach of any warranty, the Content, or the Creator’s violation of any law or third-party right.'
      ),
    ],
  },
  {
    heading: '15. Limitation of liability',
    blocks: [
      p(
        'To the maximum extent permitted by law, BCM is not liable for any indirect or consequential loss, or loss of profit, income or opportunity. BCM’s total liability to the Creator under this Agreement is limited to the unpaid Fees properly due for Approved Content under BCM Mandates.'
      ),
    ],
  },
  {
    heading: '16. Independent contractor',
    blocks: [
      p(
        'The Creator is an independent contractor and not an employee, partner or agent of BCM or any Client. The Creator is responsible for their own taxes, equipment, insurance and costs, except as stated in a Brief.'
      ),
    ],
  },
  {
    heading: '17. Governing law and jurisdiction',
    blocks: [
      p(
        'This Agreement is governed by the laws of India. The courts at Mumbai, Maharashtra have exclusive jurisdiction over any dispute arising from or relating to it, including for Creators located outside India.'
      ),
    ],
  },
  {
    heading: '18. Force majeure',
    blocks: [
      p(
        'Neither Party is liable for delay or failure to perform caused by events beyond its reasonable control, such as natural disasters, serious illness or injury, government action or internet outages, provided it notifies the other Party promptly and takes reasonable steps to limit the impact. If a force majeure event prevents delivery of a Mandate for more than 7 days, BCM may cancel that Mandate without liability to either Party.'
      ),
    ],
  },
  {
    heading: '19. General',
    blocks: [
      ul([
        'Order of precedence: for BCM Mandates, the Brief prevails over this Agreement, and this Agreement prevails over the Terms of Use. For everything else, this Agreement and the Terms of Use apply together.',
        'Changes: BCM may update this Agreement by giving at least 15 days’ notice by email or through the Platform. If the Creator does not agree, the Creator may terminate under Section 4. Continued use after the changes take effect means acceptance. Changes do not affect Mandates already accepted.',
        'Notices: notices to BCM go to sid@blackcoffee.media. Notices to the Creator go to the email linked to their account.',
        'Assignment: the Creator may not assign or subcontract this Agreement or any Mandate without BCM’s written consent. BCM may assign it to an affiliate or successor.',
        'Severability: if any provision is found invalid or unenforceable, it will be enforced to the maximum extent permitted and the rest of this Agreement remains in force.',
        'No waiver: failure to enforce a right is not a waiver of it.',
        'Entire agreement: this Agreement, the Terms of Use, the Privacy Policy and each Brief form the entire agreement between the Parties on this subject.',
      ]),
    ],
  },
  {
    heading: '20. Acceptance',
    blocks: [
      p(
        'By clicking "I Agree", the Creator confirms that they have read, understood and accept this Agreement, the Terms of Use and the Privacy Policy, and that the information in their profile is accurate.'
      ),
    ],
  },
];
