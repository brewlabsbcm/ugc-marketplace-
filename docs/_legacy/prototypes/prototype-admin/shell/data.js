/* blackcoffee network admin: redesign prototype, round 3 (14 November 2026).
   Made-up data throughout. Today views: the test-run screenshots where there are some,
   and plain descriptions where a screenshot would show real people's details. */
window.SHELL = {
  client: { name: 'blackcoffee network', logo: '', subtitle: 'Admin rebuild: campaigns, offers, payments' },
  domain: 'ugc.blackcoffee.media',

  kinds: { structure: 'Structure', fix: 'Broken today', ux: 'Easier', scale: 'Scale', trust: 'Trust', money: 'Money' },

  labels: {
    native: { tag: 'EXISTING', means: 'already built, moves or is restyled', color: '#17683f' },
    custom: { tag: 'NEW CODE', means: 'built in this round', color: '#b4530a' },
    app: { tag: 'DATABASE', means: 'needs the new campaign, deal or invoice tables', color: '#5b33b8' },
    todo: { tag: 'NEEDS INPUT', means: 'from BCN', color: '#a3231b' }
  },

  docs: [
    { id: 'start', label: 'Start here', src: 'docs/start.html' },
    { id: 'audit', label: 'Audit', src: 'docs/audit.html' },
    { id: 'plan', label: 'Build plan', src: 'docs/plan.html' },
    { id: 'questions', label: 'Questions', src: 'docs/questions.html' }
  ],

  pages: [
    {
      id: 'home', label: 'Home', src: 'site/home.html',
      before: { kind: 'none', caption: 'Today: Dashboard is a grid of counts and lists, and Inbox is a separate page of brief work only. In round 2 they became one long “Today” queue; you asked for a calmer home and the queue on its own page.' },
      notes: [
        { n: 7, k: 'structure', t: 'Six places',
          was: 'Dashboard, Inbox, Creators, Brands, Briefs, Brief requests, Leads, Payments, Settings, System health.',
          now: 'Home, To do, Campaigns, Creators, Brands, Payments. On a phone: Home, To do, Campaigns, Creators, Payments at the bottom; Brands and Settings under Menu.',
          why: 'Each job has one home. Home is for orientation, To do is for clearing work.' },
        { n: 1, k: 'ux', t: 'One line, not a wall',
          was: 'Counts and lists all at once.',
          now: 'A greeting, the date and one sentence: how many things wait on BCN and how many are late.',
          why: 'You asked for a home that feels productive without throwing text at you.' },
        { n: 2, k: 'ux', t: 'Three things first',
          was: 'Seventeen rows of equal weight.',
          now: 'The three most urgent items as cards, each with one button. The rest is one tap away in To do.',
          why: 'Most mornings, three decisions unblock everything else.' },
        { n: 3, k: 'structure', t: 'Live campaigns as cards',
          was: 'No view of how each brand’s work is going.',
          now: 'Each live campaign: stage, videos approved, creators paid, and the next thing that needs BCN.',
          why: 'You see which brand is behind before the brand asks.' },
        { n: 4, k: 'ux', t: 'This week',
          was: 'Due dates only inside each brief.',
          now: 'Seven days: late videos, offers that end, scripts due, picks due to brands.',
          why: 'Plan the week in ten seconds.' },
        { n: 5, k: 'money', t: 'Money at a glance',
          was: 'Payment totals on the Payments page only.',
          now: 'To pay now, invoices still to come, paid since April, and a month-by-month chart. Hover a month for its total.',
          why: 'Cash planning without opening Payments.' },
        { n: 6, k: 'ux', t: 'What is coming in',
          was: 'Applications and leads had no count anywhere on the dashboard.',
          now: 'Applications, leads, counter-offers and brands to activate, each a link.',
          why: 'Nothing new waits unseen.' }
      ]
    },
    {
      id: 'todo', label: 'To do', src: 'site/todo.html',
      before: { kind: 'none', caption: 'Today: the Inbox shows brief work only. It has no slot for a creator application, a website lead or a brand sign-up, which is why your test application and lead never appeared. Payments also showed in both Inbox and Payments.' },
      notes: [
        { n: 1, k: 'fix', t: 'Called what it is',
          was: '“Inbox”, which sounded like messages.',
          now: '“To do”: everything waiting on BCN, oldest first, with how many are overdue.',
          why: 'You asked what a platform inbox meant. This name answers it.' },
        { n: 2, k: 'ux', t: 'Filter by kind and by person',
          was: 'Fixed sections you scrolled through.',
          now: 'A chip per kind, and Everyone / Dhruv / Nupur.',
          why: 'Clear one kind at a time, or just your own.' },
        { n: 3, k: 'fix', t: 'Every source in one list',
          was: 'Brief work only.',
          now: 'Applications, leads, brand sign-ups, campaign requests, counter-offers, applicants, agreements, shipping, scripts, videos, invoices and messages. One button each.',
          why: 'If it needs BCN, it is here. The team gets the same list as one 9:00 email.' },
        { n: 4, k: 'structure', t: 'Counter-offers are work too',
          was: 'Fees were agreed offline.',
          now: 'A counter-offer is a to-do with its deadline, and opens straight into the answer panel.',
          why: 'Offers expire. A late answer loses the creator.' }
      ]
    },
    {
      id: 'campaigns', label: 'Campaigns', src: 'site/campaigns.html',
      before: { kind: 'none', caption: 'No campaigns page today. The top level is “Briefs”, and “campaign” means different things in the creator and admin portals.' },
      notes: [
        { n: 1, k: 'structure', t: 'Campaign is the top level',
          was: 'Briefs at the top, brand requests on a separate page.',
          now: 'Brand → campaign → briefs → creators. Brand requests arrive as campaign requests in their own tab.',
          why: 'One campaign is one piece of business with one brand, from casting to the last payment.' },
        { n: 2, k: 'scale', t: 'Search and filters run in the database',
          was: 'Every list loads every row.',
          now: 'Search, filter by brand and by who runs it, 10 per page.',
          why: 'At 100 brands the page is as fast as it is today.' },
        { n: 3, k: 'ux', t: 'Progress in one line',
          was: 'Status per brief only.',
          now: 'Stage, videos approved, creators paid and what is next.',
          why: 'Answer “where are we?” without opening anything.' }
      ]
    },
    {
      id: 'campaign', label: 'Campaign', src: 'site/campaign.html',
      views: [
        { label: 'Overview', src: 'site/campaign.html' },
        { label: 'Creators', src: 'site/campaign.html?tab=creators' },
        { label: 'Payments', src: 'site/campaign.html?c=hearth-diwali&tab=payments' },
        { label: 'Messages', src: 'site/campaign.html?tab=messages' },
        { label: 'A brand’s request', src: 'site/campaign.html?c=brew-festive' }
      ],
      before: { kind: 'none', caption: 'Today the brief page carries the whole project. Payments for its creators are on the Payments page, and in the Inbox.' },
      notes: [
        { n: 1, k: 'ux', t: 'A back link on every page',
          was: 'Breadcrumbs only on some pages.',
          now: '“← Campaigns” at the top of every detail page and “← Back to …” in every panel. Back returns to the list as you left it.',
          why: 'You asked for easy navigation back.' },
        { n: 2, k: 'structure', t: 'Four stages',
          was: 'Seven creator steps per brief, nothing for the campaign.',
          now: 'Creators → videos → invoices and payment → completed, with where each stands.',
          why: 'The same four stages for every campaign, so status reads the same everywhere.' },
        { n: 3, k: 'trust', t: 'Can’t complete until everyone is paid',
          was: 'A brief could be marked done with creators unpaid.',
          now: 'Lists what is left (videos, open offers, unpaid creators) and refuses until all three are clear. The database enforces it.',
          why: 'A completed campaign means everyone was paid. Analytics can rely on it.' },
        { n: 4, k: 'money', t: 'Committed, budget, brand fee, paid',
          was: 'Rates per creator per brief, no total.',
          now: 'What is committed to creators against the budget, what the brand pays, and what is paid.',
          why: 'You see the margin while the campaign runs.' },
        { n: 5, k: 'structure', t: 'Briefs inside the campaign',
          was: 'Each brief was its own project.',
          now: 'Each brief with how many of its videos are placed, what is committed, and open counter-offers.',
          why: 'Kora’s unboxings and routines are two briefs of one campaign.' },
        { n: 6, k: 'structure', t: 'One row per creator',
          was: 'A creator on two briefs had two journeys, two agreements, two invoices.',
          now: 'Their part in every brief (videos × fee), one agreement, one total.',
          why: 'Aisha is on both Kora briefs: she signs once and invoices ₹32,000 once.' },
        { n: 7, k: 'money', t: 'One invoice per creator per campaign',
          was: 'An invoice per brief, tracked elsewhere.',
          now: 'What each creator is owed and where their invoice is. They can invoice only once all their videos are approved and their profile is complete.',
          why: 'The strict rules you asked for, visible to BCN too.' },
        { n: 8, k: 'ux', t: 'Brand and creator threads together',
          was: 'Messages in different tabs on different pages.',
          now: 'Every conversation for this campaign, brand first.',
          why: 'Answer everyone from one screen.' }
      ]
    },
    {
      id: 'brief', label: 'Brief and offers', src: 'site/brief.html',
      views: [
        { label: 'Creators and deals', src: 'site/brief.html' },
        { label: 'Answer a counter-offer', src: 'site/brief.html#neg-c3' },
        { label: 'Add creators', src: 'site/brief.html#pick' },
        { label: 'Open brief: applicants', src: 'site/brief.html?b=b3&tab=applied' },
        { label: 'The brief', src: 'site/brief.html?tab=brief' }
      ],
      before: { kind: 'none', caption: 'Today the brief page is the project: shortlist, journey board, sheet, timeline, messages. The fee is one number per creator, typed in, with no record of how it was agreed.' },
      notes: [
        { n: 1, k: 'structure', t: 'The brief’s terms in one line',
          was: 'Spread over a form.',
          now: 'Brand, format, how creators join, the starting fee and whether it can be negotiated, the due date. Back goes to the campaign.',
          why: 'You never lose your place.' },
        { n: 2, k: 'money', t: 'Placed, committed, open, approved',
          was: 'A count of creators.',
          now: 'Videos placed against videos needed, what is committed, offers still open, videos approved.',
          why: 'A brief is full when its videos are placed, not when it has N creators.' },
        { n: 3, k: 'structure', t: 'Each creator has their own deal',
          was: 'One fee for everyone on a brief; different terms meant a new brief.',
          now: 'Videos × fee per creator: Aisha 2 Reels at ₹7,000, Kabir 1 at ₹6,000, on the same brief.',
          why: 'Your team’s question: 3 videos from one creator and 2 from another at different prices is one brief with two deals.' },
        { n: 4, k: 'money', t: 'Counter-offers in the list',
          was: 'Negotiation on WhatsApp.',
          now: 'Highlighted, with what they asked and when the offer ends. Respond opens the answer panel.',
          why: 'Every fee has a record of how it was agreed.' },
        { n: 5, k: 'money', t: 'Open briefs: apply or suggest a fee',
          was: 'Creators applied with a message.',
          now: 'Each applicant either accepts the fee or asks for another one, with a reason. Sort by lowest ask.',
          why: 'You see the real price before you pick.' },
        { n: 6, k: 'ux', t: 'The brief as the creator sees it',
          was: 'Brief fields spread over a form.',
          now: 'Facts first (make, videos needed, fee, negotiable, due, product), then the brief, the script and references.',
          why: 'What you read is what the creator reads.' },
        { n: 7, k: 'trust', t: 'The offer history',
          was: 'Nothing recorded.',
          now: 'Every offer and counter-offer with its amount, note and date.',
          why: 'Anyone at BCN can pick up a negotiation where it stands.' },
        { n: 8, k: 'money', t: 'What you need to decide',
          was: 'Look it up in three places.',
          now: 'The brief fee, their usual fee, what others on the brief agreed, and the budget left.',
          why: 'A fair answer in a minute.' },
        { n: 9, k: 'money', t: 'Four answers',
          was: 'No way to answer in the platform.',
          now: 'Accept their ask. Counter, optionally as a final offer. Keep your first offer as final. Or withdraw.',
          why: 'Exactly the options your team described: negotiate, lock it, or don’t negotiate at all.' },
        { n: 10, k: 'ux', t: 'Pick creators in a panel, not a dropdown',
          was: 'A dropdown of names.',
          now: 'The roster in a panel, filtered to the brief’s category, with followers, city and usual fee. Tick and add.',
          why: 'You answered “what happens when BCN picks?”: you choose from the roster with what you need to judge.' }
      ]
    },
    {
      id: 'new-campaign', label: 'New campaign', src: 'site/new-campaign.html',
      views: [
        { label: 'BCN picks', src: 'site/new-campaign.html' },
        { label: 'Open to apply', src: 'site/new-campaign.html?join=open' }
      ],
      before: { kind: 'none', caption: 'Today: “New brief” with the brand chosen inside it, and one creator count and one fee per brief. Round 2 had the same fields, which you flagged.' },
      notes: [
        { n: 1, k: 'structure', t: 'The campaign first',
          was: 'No campaign to create.',
          now: 'Brand, name, who runs it and the deadline.',
          why: 'A campaign is one brand’s piece of work.' },
        { n: 2, k: 'money', t: 'Budget and what the brand pays',
          was: '“Budget for creators” next to a single fee per creator, which didn’t add up.',
          now: 'Budget for creators is the ceiling for all fees together. What the brand pays is optional, to show margin. Both BCN only.',
          why: 'Fees are now per creator, so the budget is the one campaign-level number.' },
        { n: 3, k: 'structure', t: 'A brief is one kind of video',
          was: '“Creators” and “Fee per creator” on the brief.',
          now: 'Title, format, platforms, product, due date and the brief. No fee or creator count here.',
          why: 'Different creative, new brief. Different terms, same brief.' },
        { n: 4, k: 'ux', t: 'Two ways to cast, explained',
          was: 'Two buttons with no explanation.',
          now: 'BCN picks: you send each creator an offer. Open to apply: matching creators see it at your fee and apply or suggest one.',
          why: 'You asked what happens when BCN picks.' },
        { n: 5, k: 'money', t: 'Offers per creator',
          was: 'One number for everyone.',
          now: 'Each creator with their own videos and fee per video, and the total. The summary updates as you type.',
          why: 'Three creators, three different deals, one brief.' },
        { n: 6, k: 'money', t: 'Open brief: videos and fee',
          was: 'Creators × fee.',
          now: 'Videos needed and fee per video. You decide how many each applicant makes when you pick them.',
          why: 'Placing videos, not seats.' },
        { n: 7, k: 'trust', t: 'Says what will happen',
          was: 'Saving did different things depending on hidden options.',
          now: 'Budget, offers, what is left, margin if everyone agrees, and who gets what when you press the button.',
          why: 'Nothing is committed until a creator accepts.' }
      ]
    },
    {
      id: 'applications', label: 'Applications', src: 'site/creators.html',
      views: [
        { label: 'List', src: 'site/creators.html' },
        { label: 'Details open', src: 'site/creators.html#a1' }
      ],
      before: { kind: 'frame', src: 'before/shot.html?i=creators-applications.png&c=Today%2C%20from%20the%20test%20run%3A%20category%20and%20sample%20links%20take%20two%20columns%2C%20Details%20opens%20a%20plain%20list%2C%20and%20there%20are%20no%20pages.' },
      notes: [
        { n: 1, k: 'ux', t: 'Plain words at the top', was: '“Review new applicants, or browse everyone on the roster.”', now: 'Says what the list is and how it is sorted.', why: 'To the point.' },
        { n: 2, k: 'ux', t: 'Applications and Roster', was: 'Applications and All creators, every status mixed in.', now: 'Applications (waiting for a decision) and Roster (approved).', why: 'Two jobs, two lists.' },
        { n: 3, k: 'fix', t: 'A clean row, 10 to a page', was: 'Select, creator, category, submitted, sample links, status, four buttons. No pages.', now: 'Who and where, Instagram with followers, how long they have waited. Category and samples are in Details.', why: 'You asked for this.' },
        { n: 4, k: 'ux', t: 'Approve with undo', was: 'Approve sent the email at once.', now: 'Approve, then 6 seconds to undo before the email goes.', why: 'Mis-taps on a phone don’t send emails.' },
        { n: 5, k: 'trust', t: 'Instagram numbers and their source', was: 'A typed follower count, shown like a verified one.', now: 'Verified numbers read from Instagram, or a note that they were typed in.', why: 'You and brands can trust the numbers.' },
        { n: 6, k: 'ux', t: 'Details that read like a profile', was: 'A long plain list.', now: 'What they make, languages, bio, sample tiles with platform logos, how they shoot, contact, application.', why: 'Judge an applicant in 20 seconds.' },
        { n: 7, k: 'ux', t: 'Decide inside the panel', was: 'Buttons only on the row.', now: 'Reject, Edit and Approve fixed at the bottom.', why: 'Read, then decide, in one place.' },
        { n: 8, k: 'ux', t: 'Back, previous, next', was: 'Close, then find the next row.', now: '“← Back to applications” and Prev / Next with “1 of 6”.', why: 'Work through six applications without closing anything.' }
      ]
    },
    {
      id: 'roster', label: 'Roster', src: 'site/creators.html?tab=roster',
      before: { kind: 'frame', src: 'before/shot.html?i=creators-followers.png&c=Today%3A%20the%20followers%20filter%20is%20a%20dropdown%20with%20four%20fixed%20minimums%2C%20and%20every%20creator%20loads%20on%20one%20page.' },
      notes: [
        { n: 1, k: 'ux', t: 'Filters that stay', was: 'Filters reset when you came back from a creator.', now: 'Filters and page live in the address. Back from a creator returns to the same search, same page.', why: 'Comparing creators no longer means re-filtering.' },
        { n: 2, k: 'ux', t: 'Counts on both tabs', was: 'A count on Applications only.', now: 'How many wait, how many are on the roster.', why: 'You know the network’s size at a glance.' },
        { n: 5, k: 'ux', t: 'Filters on one line', was: 'Spread across the page.', now: 'Name or handle, category, city, language, followers, verified.', why: 'Five creators for a brief in a minute.' },
        { n: 6, k: 'ux', t: 'Followers as a slider', was: 'A dropdown: 5K+, 10K+, 50K+, 100K+.', now: 'A slider with two ends, 1K to 1M+.', why: 'You asked for a slider. Brands want a band, not only a minimum.' },
        { n: 7, k: 'scale', t: '10 per page, counted by the database', was: 'Every creator in one list.', now: '10 per page with “1–10 of 34” and page numbers.', why: 'At 2,000 creators it still opens in under a second.' }
      ]
    },
    {
      id: 'creator', label: 'Creator', src: 'site/creator.html',
      views: [
        { label: 'Profile', src: 'site/creator.html' },
        { label: 'Deals', src: 'site/creator.html?tab=deals' },
        { label: 'Payments', src: 'site/creator.html?tab=payments' }
      ],
      before: { kind: 'none', caption: 'Today: a creator page with history and an edit form. Not shown because it holds a real creator’s details.' },
      notes: [
        { n: 1, k: 'ux', t: 'Back to the roster, as you left it', was: 'A breadcrumb to an unfiltered list.', now: '“← Roster” returns to your filtered page. Add to a brief is the main button.', why: 'Casting is the most common reason to open a creator.' },
        { n: 2, k: 'trust', t: 'Verified numbers with a date', was: 'Follower count only.', now: 'Followers, reach, engagement, views, audience and cities, read from Instagram every Monday.', why: 'The same numbers a brand sees.' },
        { n: 3, k: 'money', t: 'What they charge, and what they agreed', was: 'A typed rate.', now: 'Their usual fee from the application, and the range they actually agreed with BCN.', why: 'Better first offers, fewer counters.' },
        { n: 4, k: 'trust', t: 'Ready to be paid', was: 'Bank details shown in the profile.', now: 'Four checks: agreement, PAN, address, bank. The details themselves stay with owners.', why: 'You see at once whether they can invoice.' },
        { n: 5, k: 'money', t: 'Every deal and how it was agreed', was: 'No history of fees.', now: 'Each deal with videos × fee and whether it was countered.', why: 'Negotiation history informs the next offer.' }
      ]
    },
    {
      id: 'brands', label: 'Brands and leads', src: 'site/brands.html',
      views: [
        { label: 'Brands', src: 'site/brands.html' },
        { label: 'Leads', src: 'site/brands.html?tab=leads' },
        { label: 'A lead open', src: 'site/brands.html?tab=leads#l2' }
      ],
      before: { kind: 'none', caption: 'Today: Brands and Leads are separate pages. Brands that need activating are mixed into the list. Leads were missing from the Inbox.' },
      notes: [
        { n: 1, k: 'ux', t: 'Brands and future brands together', was: 'Two pages.', now: 'Brands and Leads as two tabs.', why: 'A lead becomes a brand.' },
        { n: 2, k: 'structure', t: 'Counts on the tabs', was: 'No count of new leads.', now: 'Counts here, and new leads in To do.', why: 'A lead that waits a week is lost.' },
        { n: 3, k: 'fix', t: 'Columns that line up', was: 'In round 2, a row with an extra button pushed its own columns sideways.', now: 'Every row shares the header’s columns, and Status is its own column.', why: 'You flagged the alignment. It is fixed for every table at once.' },
        { n: 4, k: 'ux', t: 'A lead opens with everything they wrote', was: 'A table row.', now: 'Message, budget, contact with WhatsApp, notes, Make them a brand.', why: 'Call them with the context in front of you.' }
      ]
    },
    {
      id: 'brand', label: 'Brand', src: 'site/brand.html',
      before: { kind: 'none', caption: 'Today: a brand page with its briefs and contact. Not shown because it holds a real brand’s details.' },
      notes: [
        { n: 1, k: 'ux', t: 'New campaign from the brand', was: 'New brief, then choose the brand.', now: 'Start a campaign with the brand already chosen. Back goes to Brands.', why: 'Most campaigns start from a call with the brand.' },
        { n: 2, k: 'structure', t: 'The brand in four numbers', was: 'No totals.', now: 'Live campaigns, all campaigns, videos approved, spent with creators.', why: 'Ready for a renewal conversation.' },
        { n: 3, k: 'structure', t: 'Every campaign', was: 'Briefs only.', now: 'Campaigns with stage and progress.', why: 'The account’s history on one page.' },
        { n: 4, k: 'trust', t: 'Who can log in', was: 'Hidden.', now: 'Each login, last sign-in, and a password reset button.', why: 'Answer “I can’t log in” in ten seconds.' }
      ]
    },
    {
      id: 'payments', label: 'Payments', src: 'site/payments.html',
      views: [
        { label: 'To pay', src: 'site/payments.html' },
        { label: 'Check and pay', src: 'site/payments.html#pay1' },
        { label: 'Waiting for invoice', src: 'site/payments.html?tab=waiting' },
        { label: 'Reports', src: 'site/payments.html?tab=reports' }
      ],
      before: { kind: 'none', caption: 'Today: Payments shows to pay, paid and by campaign, and the Inbox shows “clear payment” for the same items. Creators upload any PDF or paste a link; nothing checks it.' },
      notes: [
        { n: 1, k: 'structure', t: 'One invoice per creator per campaign', was: 'Per brief, per creator.', now: 'Said in the first line, with how it is paid today.', why: 'Everyone knows what one invoice covers.' },
        { n: 2, k: 'money', t: 'Look at any period', was: 'Fixed lists.', now: 'This month, last month, quarter, financial year, all time or your own dates; by brand, campaign, creator or invoice number. The CSV is exactly what you filtered.', why: 'You asked for payments that are easy to analyse any day.' },
        { n: 3, k: 'money', t: 'Totals for the period', was: 'Totals mixed together.', now: 'To pay now, still to come, paid in the period, and how long from invoice to payment.', why: 'Cash planning, and a check on how fast BCN pays.' },
        { n: 4, k: 'fix', t: 'Three states, one place', was: '“Clear payment” in two places.', now: 'Waiting for invoice → To pay → Paid, plus Reports. To do links here; it never repeats it.', why: 'Nothing is paid twice or missed.' },
        { n: 5, k: 'ux', t: 'Columns that line up', was: 'Rows shifted when a status was longer.', now: 'Creator and campaign, amount, invoice or status, action, aligned on every row.', why: 'You flagged it. Fixed everywhere at once.' },
        { n: 6, k: 'trust', t: 'A real invoice, made by the platform', was: 'Any PDF or a link.', now: 'The invoice is built from the creator’s saved details and agreed deals: from, bill to the LLP with GSTIN, number, lines per brief, totals, bank. Laid out like the sample you sent.', why: 'Every invoice has what your accountant needs, every time.' },
        { n: 7, k: 'trust', t: 'Checked before you pay', was: 'Mark paid with no checks.', now: 'Amount matches the deals, every video approved, PAN matches, invoice number unique, and a warning if bank details changed recently.', why: 'Changed bank details are the most common payment fraud. You confirm by phone first.' },
        { n: 8, k: 'money', t: 'Manual now, payouts later', was: 'Mark as paid only.', now: 'Bank transfer recorded with date and UTR. Payouts is shown, switched off: the same record will take a payout reference later.', why: 'When you add payouts, nothing else on this page changes.' },
        { n: 9, k: 'money', t: 'Paid per month', was: 'No history view.', now: 'A chart of the financial year. Hover a month for its total and number of creators.', why: 'See the trend at a glance.' },
        { n: 10, k: 'money', t: 'By brand', was: 'No breakdown.', now: 'Campaigns, creators, videos and paid per brand.', why: 'Who your biggest accounts are, in money.' },
        { n: 11, k: 'trust', t: 'Sent back, with a reason', was: 'No way to reject an invoice.', now: 'Send back with a reason; the creator corrects it and sends it again.', why: 'Wrong invoices are fixed by the person who made them.' }
      ]
    },
    {
      id: 'system', label: 'Toasts and emails', src: 'site/system.html',
      before: { kind: 'none', caption: 'Today: toasts on some saves only, nothing on log in or log out. Emails are plain text on white.' },
      notes: [
        { n: 6, k: 'ux', t: 'How every toast looks', was: 'A dark pill on a dark page, on some actions only.', now: 'A card in the opposite colour to the page: a mark for the kind, one line, an optional second line, Undo where it can be undone.', why: 'You asked to see them.' },
        { n: 2, k: 'fix', t: 'A toast for every change', was: 'Nothing on log in, log out, copy or most saves.', now: 'Log in, log out, every save, approve, offers, pay, copy, and every failure.', why: 'People can tell that what they did worked.' },
        { n: 3, k: 'ux', t: 'One email template', was: 'Plain emails.', now: 'Off-white, the wordmark, a short headline, the facts in a box, one button.', why: 'Looks like BCN in every inbox.' },
        { n: 4, k: 'ux', t: 'Every email listed', was: 'Spread across the code.', now: 'Who gets what, and when, including the new offer, final-offer and ready-to-invoice emails.', why: 'Fewer emails, none missing.' },
        { n: 5, k: 'trust', t: 'Links look the same everywhere', was: 'Instagram handles linked on one form only.', now: 'Instagram and YouTube: logo, @handle, followers. Phone with WhatsApp. Email with Copy.', why: 'You flagged the Instagram link.' },
        { n: 1, k: 'ux', t: 'No icon library', was: 'Lucide icons throughout.', now: 'Words for actions, real logos for platforms.', why: 'You asked for this.' }
      ]
    }
  ]
};
