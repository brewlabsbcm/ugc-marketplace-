/* blackcoffee network brand portal: redesign prototype (15 November 2026).
   One made-up brand contact, Ishaan Kapoor at Vayu Active, with a campaign in progress.
   Today views: screenshots of the live brand portal, taken with the [TEST] brand account. */
window.SHELL = {
  client: { name: 'blackcoffee network', logo: '', subtitle: 'Brand side: what a brand sees and does' },
  domain: 'ugc.blackcoffee.media',

  kinds: { structure: 'Structure', fix: 'Broken today', ux: 'Easier', trust: 'Trust', money: 'Money' },

  labels: {
    native: { tag: 'EXISTING', means: 'already built, moves or is restyled', color: '#17683f' },
    custom: { tag: 'NEW CODE', means: 'built in this round', color: '#b4530a' },
    app: { tag: 'DATABASE', means: 'needs a database change', color: '#5b33b8' },
    todo: { tag: 'NEEDS INPUT', means: 'from BCN', color: '#a3231b' }
  },

  docs: [
    { id: 'start', label: 'Start here', src: 'docs/start.html' },
    { id: 'audit', label: 'Audit', src: 'docs/audit.html' },
    { id: 'questions', label: 'Questions', src: 'docs/questions.html' }
  ],

  pages: [
    {
      id: 'campaigns', label: '1 Campaigns', src: 'site/campaigns.html',
      views: [
        { label: 'With campaigns', src: 'site/campaigns.html' },
        { label: 'New brand, nothing yet', src: 'site/campaigns.html?v=empty' }
      ],
      before: { kind: 'frame', src: 'before/shot.html?i=camps.png&c=Today%2C%20live%3A%20Campaigns%20(added%20on%2014%20Nov%20and%20not%20yet%20reviewed)%20with%20an%20%E2%80%9CAll%20briefs%E2%80%9D%20button%20beside%20Request%20a%20campaign.' },
      notes: [
        { n: 1, k: 'structure', t: 'One list, the campaign is the unit', was: 'Campaigns and a separate Briefs list, plus an “All briefs” button that did the same thing differently.', now: 'Campaigns only. Each row: how many briefs and creators, videos approved out of wanted, status, due date. A brand opens a campaign to see its briefs.', why: 'One place to look. No second list to confuse.' },
        { n: 2, k: 'ux', t: 'Only what needs them', was: 'Approvals hidden in the menu, a badge the only hint.', now: 'A strip at the top: “2 creators to approve and 1 video to review”, with one button.', why: 'Brands visit rarely. The first thing they see is the thing BCN is waiting for.' },
        { n: 3, k: 'structure', t: '“All briefs” removed', was: 'A button next to Request a campaign.', now: 'Gone. A brand reaches a brief by opening its campaign.', why: 'Your call: the brand goes and sees the brief inside the campaign.' }
      ]
    },
    {
      id: 'campaign', label: '2 Campaign', src: 'site/campaign.html?c=run',
      views: [
        { label: 'In progress', src: 'site/campaign.html?c=run' },
        { label: 'Requested by the brand', src: 'site/campaign.html?c=winter' },
        { label: 'Done', src: 'site/campaign.html?c=monsoon' }
      ],
      before: { kind: 'frame', src: 'before/shot.html?i=camp.png&c=Today%2C%20live%3A%20a%20campaign%20with%20three%20numbers%20and%20its%20briefs.' },
      notes: [
        { n: 1, k: 'ux', t: 'Four stages a brand understands', was: 'Three counts that read 0.', now: 'Requested, Creators, Videos, Done, each with where it is.', why: 'Answers “where are we?” without a question to BCN.' },
        { n: 2, k: 'structure', t: 'A card per brief', was: 'A plain row.', now: 'Title, format, due date, who is on it as avatars, and videos approved. Anything waiting on the brand says so.', why: 'The whole campaign in one scan.' },
        { n: 3, k: 'trust', t: 'No money anywhere', was: 'The brief page could show budget and pay per creator.', now: 'No fee, budget or per-creator pay on any brand page.', why: 'What BCN pays a creator is between BCN and the creator. We can pay 5K and charge 6K.' },
        { n: 4, k: 'ux', t: 'Talk to BCN on the page', was: 'A thread inside each brief only.', now: 'A short thread on the campaign too.', why: 'Questions don’t go to WhatsApp.' }
      ]
    },
    {
      id: 'brief', label: '3 Brief', src: 'site/brief.html?c=run&b=b1',
      views: [
        { label: 'Creators', src: 'site/brief.html?c=run&b=b1&tab=creators' },
        { label: 'Videos', src: 'site/brief.html?c=run&b=b2&tab=videos' },
        { label: 'Creator profile', src: 'site/brief.html?c=run&b=b1&tab=creators#p-c2' },
        { label: 'A video to review', src: 'site/brief.html?c=run&b=b2&tab=videos#v-c3' },
        { label: 'The brief', src: 'site/brief.html?c=run&b=b1&tab=details' }
      ],
      before: { kind: 'frame', src: 'before/shot.html?i=brief.png&c=Today%2C%20live%3A%20a%20brief%20page%20with%20the%20brief%2C%20creators%20and%20messages.' },
      notes: [
        { n: 1, k: 'structure', t: 'Back goes to the campaign', was: 'Back went to a list of all briefs.', now: 'Back to the campaign it belongs to.', why: 'You always know where you are.' },
        { n: 2, k: 'trust', t: 'Who is working, and their profiles', was: 'Names and statuses.', now: 'Each creator with Instagram handle, followers and a verified mark. Profile opens their real numbers, samples, and why BCN suggests them.', why: 'The brand sees who is making its videos.' },
        { n: 3, k: 'ux', t: 'Videos show once BCN has checked them', was: 'Hidden in a tab called “Scripts and videos”.', now: 'A list: creator, video status, one button. “Being made” and “BCN is checking” show but can’t be opened.', why: 'Brands only review work that is ready.' },
        { n: 4, k: 'money', t: 'The brief, without money', was: 'Showed budget and pay per creator.', now: 'What we’re making, format, number of creators, due date, product.', why: 'No commercials on a brand page.' }
      ]
    },
    {
      id: 'approvals', label: '4 Approvals', src: 'site/approvals.html',
      views: [
        { label: 'What BCN waits on', src: 'site/approvals.html' },
        { label: 'Review a creator', src: 'site/approvals.html#creator' },
        { label: 'Review a video', src: 'site/approvals.html#video' }
      ],
      before: { kind: 'frame', src: 'before/shot.html?i=approvals.png&c=Today%2C%20live%3A%20Approvals%20with%20the%20%5BTEST%5D%20brand%20account.' },
      notes: [
        { n: 1, k: 'structure', t: 'Two things, nothing else', was: 'A mixed list.', now: 'Creators to approve, and videos to review. Each with a count.', why: 'Matches how you want brands to use the platform: little, and clearly.' },
        { n: 2, k: 'trust', t: 'Creator approval is optional', was: 'The shortlist always went to the brand.', now: 'It only appears here when BCN chooses to send a creator for approval. Otherwise BCN starts them and the brand just sees who is working.', why: 'Your rule: not necessarily always. It’s BCN’s option, per creator.' },
        { n: 3, k: 'ux', t: 'Watch, comment, approve', was: 'Approve or ask for changes in a small box.', now: 'Open the video, read BCN’s check, add comments, then approve or ask for changes. Comments reach the creator through BCN.', why: 'Real feedback, with a record.' }
      ]
    },
    {
      id: 'request', label: '5 Request a campaign', src: 'site/request.html',
      views: [
        { label: 'The form', src: 'site/request.html' },
        { label: 'Sent', src: 'site/request.html?v=sent' }
      ],
      before: { kind: 'frame', src: 'before/shot.html?i=new.png&c=Today%2C%20live%3A%20the%20New%20brief%20form%20with%20Max%20budget%20and%20Estimated%20pay%20per%20creator.' },
      notes: [
        { n: 1, k: 'ux', t: 'What the brand knows', was: 'A long form with budget and pay fields.', now: 'Name, what they need, creators and videos, platforms, format, product, references, deadline.', why: 'Brands tell BCN the need. BCN does the rest.' },
        { n: 2, k: 'ux', t: 'Total videos worked out', was: 'Only numbers.', now: '“6 videos in total (3 creators × 2 each)”, updating as they change it.', why: 'No arithmetic.' },
        { n: 3, k: 'money', t: 'No budget per creator', was: 'Max budget and Estimated pay per creator.', now: 'Gone. A line says BCN agrees fees with creators and sends a quote.', why: 'A brand can’t decide a creator’s pay. That’s BCN’s margin and BCN’s deal.' },
        { n: 4, k: 'trust', t: 'What happens next', was: '“Sent. BCN will review it.”', now: 'Three steps, and where the campaign shows up.', why: 'No “did it work?” emails.' }
      ]
    },
    {
      id: 'settings', label: '6 Settings', src: 'site/settings.html',
      before: { kind: 'frame', src: 'before/shot.html?i=settings.png&c=Today%2C%20live%3A%20Settings%20with%20a%20Deactivate%20account%20button.' },
      notes: [
        { n: 1, k: 'fix', t: 'Deactivate account is gone', was: 'A brand could switch itself off.', now: 'Removed from the page and from the server.', why: 'Only BCN adds or removes a brand.' },
        { n: 2, k: 'ux', t: 'Choose the emails', was: 'All or nothing.', now: 'Four switches. Replies from BCN are always on.', why: 'Brands who visit rarely rely on email.' },
        { n: 3, k: 'trust', t: 'Account is read only', was: 'Not shown.', now: 'Name, brand and email, with “write to BCN to change”.', why: 'Keeps brand accounts exactly as BCN set them.' }
      ]
    },
    {
      id: 'emails', label: 'Toasts and emails', src: 'site/emails.html',
      before: { kind: 'none', caption: 'Today: toasts on some saves, and plain emails.' },
      notes: [
        { n: 1, k: 'ux', t: 'Same system as admin and creators', was: 'Different per portal.', now: 'The same toasts and email template.', why: 'One product.' },
        { n: 2, k: 'ux', t: 'A toast for every action', was: 'Some saves only.', now: 'Log in, approve, decline, comment, request, and failures in plain words.', why: 'They know it worked.' },
        { n: 3, k: 'ux', t: 'Four emails', was: 'A few plain emails.', now: 'Request received, a creator to approve, a video to review, campaign finished.', why: 'Each says what needs them, once.' }
      ]
    }
  ]
};
