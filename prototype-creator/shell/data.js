/* blackcoffee network creator portal: redesign prototype (14 November 2026).
   One made-up creator, Meher Arora, from application to payment.
   Today views: screenshots of the live creator portal, taken with the [TEST] creator account. */
window.SHELL = {
  client: { name: 'blackcoffee network', logo: '', subtitle: 'Creator rebuild: start to end' },
  domain: 'ugc.blackcoffee.media',

  kinds: { structure: 'Structure', fix: 'Broken today', ux: 'Easier', trust: 'Trust', money: 'Money' },

  labels: {
    native: { tag: 'EXISTING', means: 'already built, moves or is restyled', color: '#17683f' },
    custom: { tag: 'NEW CODE', means: 'built in this round', color: '#b4530a' },
    app: { tag: 'DATABASE', means: 'needs the new campaign, offer or invoice tables', color: '#5b33b8' },
    todo: { tag: 'NEEDS INPUT', means: 'from BCN', color: '#a3231b' }
  },

  docs: [
    { id: 'start', label: 'Start here', src: 'docs/start.html' },
    { id: 'audit', label: 'Audit', src: 'docs/audit.html' },
    { id: 'questions', label: 'Questions', src: 'docs/questions.html' }
  ],

  pages: [
    {
      id: 'apply', label: '1 Apply', src: 'site/apply.html',
      views: [
        { label: 'About you', src: 'site/apply.html' },
        { label: 'Channels', src: 'site/apply.html?step=2' },
        { label: 'What you make', src: 'site/apply.html?step=3' },
        { label: 'Your work', src: 'site/apply.html?step=4' },
        { label: 'Check and send', src: 'site/apply.html?step=5' },
        { label: 'Sent', src: 'site/apply.html?step=sent' }
      ],
      before: { kind: 'shot', name: 'apply', caption: 'Today, live: the application form.' },
      notes: [
        { n: 7, k: 'ux', t: 'Five short steps, with the time it takes', was: 'One long form in steps without an estimate.', now: 'A bar, “Step 2 of 5: Your channels”, and “About 4 minutes”.', why: 'People finish forms they can see the end of.' },
        { n: 1, k: 'ux', t: 'Only what BCN needs to decide', was: 'Fields BCN doesn’t use to decide.', now: 'Name, email, WhatsApp number, city, age. Gender optional.', why: 'Shorter forms get more good applicants.' },
        { n: 2, k: 'trust', t: 'Connect Instagram while applying', was: 'Followers typed in; the handle was a link here and plain text everywhere else.', now: 'Connect Instagram (read only): handle, followers and engagement come from Instagram. Typing it is still possible.', why: 'BCN and brands get numbers they can trust, from the first day.' },
        { n: 3, k: 'ux', t: 'Taps, not typing', was: 'Dropdowns.', now: 'Categories (up to three), languages and styles as buttons.', why: 'Faster on a phone, and clean data for matching.' },
        { n: 4, k: 'ux', t: 'Samples with their logo', was: 'Plain text links.', now: 'Paste a link and the Instagram, YouTube or Drive logo appears. Kit, turnaround and usual fee as taps.', why: 'BCN sees at a glance where the work lives.' },
        { n: 5, k: 'ux', t: 'Check before sending', was: 'Sent straight from the last step.', now: 'A summary with Change on each part, and the privacy consent.', why: 'Fewer applications with a wrong email or handle.' },
        { n: 6, k: 'trust', t: 'What happens next', was: 'A thank-you line.', now: 'Three steps: sent, BCN looks, you get an email either way.', why: 'No “did it work?” messages on WhatsApp.' }
      ]
    },
    {
      id: 'login', label: '2 Log in and password', src: 'site/login.html?v=set',
      views: [
        { label: 'Set password (from the email)', src: 'site/login.html?v=set' },
        { label: 'Log in', src: 'site/login.html' },
        { label: 'Forgot password', src: 'site/login.html?v=forgot' },
        { label: 'Link sent', src: 'site/login.html?v=sent' },
        { label: 'Expired link', src: 'site/login.html?v=expired' }
      ],
      before: { kind: 'frame', src: 'before/shot.html?i=login-link.png&c=Today%2C%20from%20your%20test%20run%3A%20the%20approval%20and%20reset%20links%20ended%20here.%20Fixed%20today%2C%20ready%20to%20push.' },
      notes: [
        { n: 3, k: 'fix', t: 'The set-password link works', was: 'The approval email’s link always ended on “That link didn’t work”.', now: 'The link opens this page, signed in, with their email shown. Fixed in code today and tested against the live login server.', why: 'Approved creators couldn’t get in. This was the worst bug in your test run.' },
        { n: 1, k: 'ux', t: 'One login for creators and brands', was: 'The same, kept.', now: 'Email and password, Forgot password next to the field, Apply as a creator under it.', why: 'Nothing to learn.' },
        { n: 2, k: 'fix', t: 'Forgot password sends our own email', was: 'Supabase’s plain email, and a link that only worked in the same browser.', now: 'Our branded email with a link that works on any device, once, for 24 hours. Three per hour per address.', why: 'Creators often ask on a laptop and open the email on their phone.' },
        { n: 4, k: 'ux', t: 'An expired link says so', was: 'A generic error.', now: '“That link has expired” and one button to get a new one.', why: 'They fix it themselves.' }
      ]
    },
    {
      id: 'setup', label: '3 Get ready', src: 'site/setup.html',
      views: [
        { label: 'Agreement', src: 'site/setup.html' },
        { label: 'Details for invoices', src: 'site/setup.html?s=2' },
        { label: 'Bank account', src: 'site/setup.html?s=3' },
        { label: 'Instagram', src: 'site/setup.html?s=4' },
        { label: 'Done', src: 'site/setup.html?s=done' }
      ],
      before: { kind: 'shot', name: 'agreement', caption: 'Today, live: after the password, every page sends the creator to the full legal agreement first. Bank details and address are asked for later, in different places.' },
      notes: [
        { n: 6, k: 'structure', t: 'Four steps before the first invoice', was: 'The agreement gate, then bank and address somewhere in Profile, found when it was too late.', now: 'Agreement, details for invoices, bank account, Instagram, with a progress bar. It says what each one unlocks.', why: 'Your rule: no invoice until onboarding is complete. Creators see that from day one.' },
        { n: 1, k: 'trust', t: 'The agreement in plain words', was: 'A long legal page to scroll.', now: 'A five-point summary, the full agreement one tap away, and a tick to agree.', why: 'People understand what they sign. The summary needs your wording (Questions).' },
        { n: 2, k: 'money', t: 'Details for real invoices', was: 'No legal name or PAN collected for invoices.', now: 'Legal name as on PAN, PAN, GST registration (and GSTIN if yes), billing address.', why: 'Every invoice the platform makes carries what an accountant needs.' },
        { n: 3, k: 'trust', t: 'Bank account, protected', was: 'Bank details in a form anyone logged in could change.', now: 'Holder must match the legal name; IFSC fills the bank and branch; changing it later asks for the password and tells BCN.', why: 'Stops payments being redirected.' },
        { n: 4, k: 'trust', t: 'Instagram already connected', was: 'Verification in a separate place.', now: 'Done at application, shown here as complete.', why: 'One less step.' },
        { n: 5, k: 'ux', t: 'A clear finish', was: 'Straight into an empty dashboard.', now: '“You’re ready to work” and the first offer.', why: 'A good first minute.' }
      ]
    },
    {
      id: 'home', label: '4 Home', src: 'site/home.html',
      before: { kind: 'shot', name: 'home', caption: 'Today, live: Home with the [TEST] account.' },
      notes: [
        { n: 7, k: 'structure', t: 'Five places', was: 'Home, Find work, Campaigns, Earnings, Profile, Account.', now: 'Home, Find work, My work, Earnings, Profile. Account is a tab of Profile. On a phone, the five sit at the bottom.', why: '“Campaigns” meant one creator’s part in one brief. “My work” says what it is.' },
        { n: 1, k: 'ux', t: 'One line of status', was: '“Here’s what to do next.”', now: 'How many things need them today.', why: 'Calm, and true.' },
        { n: 2, k: 'ux', t: 'The next step, big', was: 'A card about the agreement, and counts that read 0.', now: 'The single most urgent thing, its deadline, and one button.', why: 'Most visits have one job.' },
        { n: 3, k: 'money', t: 'Offers on Home', was: 'No offers; the fee was “To be confirmed”.', now: 'Offers waiting on them, and fee suggestions waiting on BCN.', why: 'Offers expire. They shouldn’t be missed.' },
        { n: 4, k: 'ux', t: 'What they are making', was: 'A list of campaigns with a status word.', now: 'Each campaign in progress with videos approved.', why: 'Progress, not just a label.' },
        { n: 5, k: 'money', t: 'Money in three numbers', was: 'On Earnings only.', now: 'Paid since April, being paid, on its way.', why: 'Creators care about this most.' },
        { n: 6, k: 'trust', t: 'Can I be paid?', was: 'Hidden until invoice time.', now: 'The four set-up checks, all in one place.', why: 'No surprises at the end of a campaign.' }
      ]
    },
    {
      id: 'work', label: '5 Find work', src: 'site/work.html',
      views: [
        { label: 'Briefs', src: 'site/work.html' },
        { label: 'Apply or suggest a fee', src: 'site/work.html#w1' }
      ],
      before: { kind: 'shot', name: 'work', caption: 'Today, live: Find work had no open briefs for the [TEST] account.' },
      notes: [
        { n: 1, k: 'ux', t: 'Says how it works', was: 'Opportunities and Applied pills.', now: 'Apply at the fee shown, or suggest yours where it says negotiable. Filters as chips.', why: 'The rule is on the page.' },
        { n: 2, k: 'money', t: 'The fee first', was: 'Brief title and brand, fee inside.', now: 'Fee per video, how many from you, platform, due date, negotiable or fixed, product, and why it matches.', why: 'Creators decide on fee and fit.' },
        { n: 3, k: 'money', t: 'The fee in the panel', was: 'A separate page.', now: 'Opens in a panel with the fee at the top, then the brief.', why: 'Read and apply without losing the list.' },
        { n: 4, k: 'money', t: 'Apply, or suggest a fee with a reason', was: 'Apply with a message.', now: 'Apply at the fee, or suggest another with a reason BCN reads. Fixed-fee briefs show only Apply.', why: 'The negotiation window your team asked for, from the first contact.' }
      ]
    },
    {
      id: 'offer', label: '6 Offer', src: 'site/offer.html',
      views: [
        { label: 'New offer', src: 'site/offer.html' },
        { label: 'Fee suggested', src: 'site/offer.html?v=countered' },
        { label: 'BCN’s final offer', src: 'site/offer.html?v=final' },
        { label: 'Fixed fee', src: 'site/offer.html?v=fixed' }
      ],
      before: { kind: 'shot', name: 'campaign', caption: 'Today, live: there are no offers. A creator is added to a brief and sees “Your pay: To be confirmed” until BCN sets it offline.' },
      notes: [
        { n: 1, k: 'structure', t: 'An offer is a page', was: 'No offer; the creator was simply added.', now: 'Brand, campaign, brief, format, due date and product at the top.', why: 'Creators agree before work starts, in writing.' },
        { n: 2, k: 'money', t: 'The amount, big, with a deadline', was: '“To be confirmed”.', now: 'The total, the videos × fee behind it, and when to answer by.', why: 'Clear money, clear time.' },
        { n: 3, k: 'money', t: 'Accept, suggest a fee, or decline', was: 'No choice.', now: 'Accept in one tap. Suggest a fee with a required reason. Decline with no penalty. Fixed fees have no Suggest button; a final offer has only Accept and Decline.', why: 'Exactly your team’s negotiation rules.' },
        { n: 4, k: 'trust', t: 'How it went', was: 'WhatsApp messages.', now: 'Every offer and suggestion with its amount, reason and date.', why: 'Both sides see the same record.' },
        { n: 5, k: 'ux', t: 'What happens if you accept', was: 'A row of step names.', now: 'Five numbered steps in plain words, ending in “Paid within 15 days”.', why: 'They know the whole road before they say yes.' }
      ]
    },
    {
      id: 'campaigns', label: '7 My work', src: 'site/campaigns.html',
      views: [
        { label: 'Now', src: 'site/campaigns.html' },
        { label: 'Done', src: 'site/campaigns.html?tab=done' }
      ],
      before: { kind: 'shot', name: 'campaigns', caption: 'Today, live: “Campaigns”, one row per brief.' },
      notes: [
        { n: 1, k: 'structure', t: 'Called My work', was: '“Campaigns”, where each row was really one brief.', now: 'Offers, campaigns in progress and campaigns being paid, in one list. A campaign can hold several briefs.', why: 'Matches BCN’s side: one campaign, one invoice.' },
        { n: 2, k: 'ux', t: 'Status and money on every row', was: 'A status pill.', now: 'Where it is, a status, and the fee.', why: 'Everything at a glance.' },
        { n: 3, k: 'ux', t: 'Problems show in the row', was: 'Open each one to find out.', now: '“Changes asked on 1 video” in red.', why: 'Nothing waits unseen.' }
      ]
    },
    {
      id: 'campaign', label: '8 Campaign', src: 'site/campaign.html',
      before: { kind: 'shot', name: 'campaign', caption: 'Today, live: one brief’s page with the pay “To be confirmed”, steps as a line of words, and messages folded away.' },
      notes: [
        { n: 1, k: 'structure', t: 'One page per campaign', was: 'One page per brief.', now: 'The campaign, its briefs, and the total for all of them.', why: 'Run club stories is two briefs and one payment.' },
        { n: 2, k: 'ux', t: 'Five stages you can see', was: '“Shortlisted ✓ Campaign agreement → Script shared …” as text.', now: 'Agreement, product, videos, invoice, paid, as a bar with where each stands.', why: 'Where am I, in one glance.' },
        { n: 3, k: 'ux', t: 'Each brief with its script and video', was: 'Script and video spread down a long page.', now: 'A card per brief: fee, due date, the script from BCN with its Drive logo, the video and its status.', why: 'Everything for one video in one place.' },
        { n: 4, k: 'ux', t: 'Changes come with notes and a box', was: '“Changes requested” and a text field.', now: 'Who asked, what to change, and where to paste the new link.', why: 'Fix and resend without asking BCN what they meant.' },
        { n: 5, k: 'money', t: 'The invoice gate', was: 'Send an invoice any time once complete.', now: 'Locked until every video is approved and the profile is complete, with the checks shown.', why: 'Your strict rules, explained to the creator.' },
        { n: 6, k: 'structure', t: 'One agreement per campaign', was: 'Per brief.', now: 'Signed once, the PDF one tap away.', why: 'Less paperwork.' },
        { n: 7, k: 'ux', t: 'Messages always visible', was: 'Folded under “Messages with BCN”.', now: 'The thread beside the work.', why: 'Questions get asked, and answered.' }
      ]
    },
    {
      id: 'invoice', label: '9 Invoice', src: 'site/invoice.html',
      views: [
        { label: 'Ready to send', src: 'site/invoice.html' },
        { label: 'Not ready yet', src: 'site/invoice.html?v=locked' },
        { label: 'Sent', src: 'site/invoice.html?v=sent' },
        { label: 'Sent back', src: 'site/invoice.html?v=returned' }
      ],
      before: { kind: 'shot', name: 'earnings', caption: 'Today, live: an invoice is any uploaded PDF or photo, or a link, sent per brief. Nothing checks it.' },
      notes: [
        { n: 1, k: 'money', t: 'One invoice for the whole campaign', was: 'One per brief.', now: 'Both briefs on one invoice.', why: 'Half the invoices for creators and for BCN.' },
        { n: 2, k: 'trust', t: 'Made by the platform', was: 'Creators made their own, in any format.', now: 'Built from their saved details and the agreed fees: from, bill to the LLP with GSTIN and PAN, number, date, lines per brief, totals, bank. Laid out like your sample.', why: 'Real invoices, right every time.' },
        { n: 3, k: 'trust', t: 'Checked before it’s sent', was: 'No checks.', now: 'Fees match the deals, every video approved, name matches PAN, the number follows their series. They confirm it’s a true invoice.', why: 'BCN rarely has to send one back.' },
        { n: 4, k: 'money', t: 'Where it is after sending', was: '“BCN pays within 15 days.”', now: 'Sent, checked, paid by a date; the UTR comes by email.', why: 'No chasing.' },
        { n: 5, k: 'trust', t: 'Sent back, with what to fix', was: 'Not possible.', now: 'The reason, a link to fix it, and the invoice updates itself.', why: 'Corrected in a minute.' }
      ]
    },
    {
      id: 'earnings', label: '10 Earnings', src: 'site/earnings.html',
      before: { kind: 'shot', name: 'earnings', caption: 'Today, live: Earnings with the [TEST] account.' },
      notes: [
        { n: 1, k: 'money', t: 'By financial year', was: 'All time.', now: 'April to March, with last year one tap away.', why: 'How creators file tax.' },
        { n: 2, k: 'money', t: 'Paid, being paid, on its way', was: 'Paid, due, in progress (as ₹0), invoices to send.', now: 'Three amounts in plain words.', why: 'No zeros dressed up as numbers.' },
        { n: 3, k: 'money', t: 'Every campaign with its invoice', was: 'Campaign, pay, status, date.', now: 'Amount, status, invoice number and UTR. Tap to open the invoice.', why: 'Proof of every payment.' },
        { n: 4, k: 'money', t: 'All invoices for the year', was: 'Not available.', now: 'One download.', why: 'Tax time in one click.' }
      ]
    },
    {
      id: 'profile', label: '11 Profile', src: 'site/profile.html',
      views: [
        { label: 'Profile', src: 'site/profile.html' },
        { label: 'Payment and tax', src: 'site/profile.html?tab=pay' },
        { label: 'Address', src: 'site/profile.html?tab=address' },
        { label: 'Account', src: 'site/profile.html?tab=account' }
      ],
      before: { kind: 'shot', name: 'profile', caption: 'Today, live: Profile, with Bank details and Shipping address as tabs, and Account as its own page.' },
      notes: [
        { n: 1, k: 'structure', t: 'Four tabs', was: 'Profile, Bank details, Shipping address, plus a separate Account page.', now: 'Profile, Payment and tax, Address, Account.', why: 'Everything about them in one place.' },
        { n: 2, k: 'trust', t: 'What brands see', was: 'A form, with no preview.', now: 'Their card as a brand sees it: verified numbers, samples with logos.', why: 'Creators improve what they can see.' },
        { n: 3, k: 'ux', t: 'Edit beside the preview', was: 'Long dropdown pickers.', now: 'Bio, categories, usual fee.', why: 'Short and clear.' },
        { n: 4, k: 'money', t: 'Payment and tax', was: 'Bank details only.', now: 'Legal name, PAN, GST, billing address, the bank account (masked), and the four checks.', why: 'What their invoices need.' },
        { n: 5, k: 'ux', t: 'Account as a tab', was: 'A separate page in the menu.', now: 'Email, password, WhatsApp reminders, light or dark, log out.', why: 'One less place.' }
      ]
    },
    {
      id: 'emails', label: 'Toasts and emails', src: 'site/emails.html',
      before: { kind: 'none', caption: 'Today: toasts on some saves only, and plain emails. There are no offer, script or ready-to-invoice emails.' },
      notes: [
        { n: 1, k: 'ux', t: 'Same system as admin', was: 'Different per portal.', now: 'The same toasts and email template, in the light theme.', why: 'One product.' },
        { n: 2, k: 'ux', t: 'A toast for every action', was: 'Some saves only.', now: 'Log in, accept, suggest, send, invoice, log out, and failures in plain words.', why: 'They know it worked.' },
        { n: 3, k: 'ux', t: 'Every email a creator gets', was: 'A few plain emails.', now: 'Received, approved, new offer, BCN’s answer, script, changes, ready to invoice, paid.', why: 'Each step announced once, to the point.' }
      ]
    }
  ]
};
