/* blackcoffee network brand portal, ideas: four suggestions beyond what was asked (15 November 2026).
   Same made-up brand contact as the brand prototype. Nothing here is built; you choose what to build. */
window.SHELL = {
  client: { name: 'blackcoffee network', logo: '', subtitle: 'Brand side: my suggestions' },
  domain: 'ugc.blackcoffee.media',

  kinds: { structure: 'Structure', fix: 'Broken today', ux: 'Easier', trust: 'Trust', money: 'Money' },

  labels: {
    native: { tag: 'EXISTING', means: 'already built, moves or is restyled', color: '#17683f' },
    custom: { tag: 'NEW CODE', means: 'built in this round', color: '#b4530a' },
    app: { tag: 'DATABASE', means: 'needs a database change', color: '#5b33b8' },
    todo: { tag: 'NEEDS INPUT', means: 'from BCN', color: '#a3231b' }
  },

  docs: [
    { id: 'start', label: 'Choose', src: 'docs/start.html' }
  ],

  pages: [
    {
      id: 'emailapprove', label: '1 Approve from the email', src: 'site/emailapprove.html',
      views: [
        { label: 'The email', src: 'site/emailapprove.html' },
        { label: 'The page it opens', src: 'site/emailapprove.html?v=page' },
        { label: 'Done', src: 'site/emailapprove.html?v=done' }
      ],
      before: { kind: 'none', caption: 'Today a brand has to log in, find Approvals, and open the video. Brands visit rarely, so many forget their password.' },
      notes: [
        { n: 1, k: 'ux', t: 'Answer from the email, no login', was: 'Log in, find Approvals, open the video.', now: 'The email has one button. It opens one page with that one video: watch, comment, approve or ask for changes.', why: 'Brands who visit once a month answer in a minute instead of waiting for a password reset.' },
        { n: 2, k: 'trust', t: 'A link that can only do one thing', was: 'Not applicable.', now: 'The link is signed, belongs to one person and one video, works once, and expires in 7 days. It reveals nothing else, and never any money.', why: 'It is as safe as a password reset link, and narrower.' },
        { n: 3, k: 'trust', t: 'What the page says', was: 'Not applicable.', now: 'Who the link is for, that it works once, when it expires, and “Not you? Ignore it”.', why: 'No surprise if it is forwarded by mistake.' }
      ]
    },
    {
      id: 'timeline', label: '2 Comments on the timeline', src: 'site/timeline.html',
      before: { kind: 'none', caption: 'Today feedback is a single box: “ask for changes” with a note.' },
      notes: [
        { n: 1, k: 'ux', t: 'Comment at the second it happens', was: 'One box for the whole video.', now: 'Drag to a point, write the comment, and it is stamped 0:12.', why: 'Creators fix exactly what was meant, so fewer rounds.' },
        { n: 2, k: 'ux', t: 'Dots on the timeline', was: 'Not applicable.', now: 'Every comment is a dot, so the brand sees where the notes are.', why: 'Easy to scan.' },
        { n: 3, k: 'structure', t: 'One thread, BCN in the middle', was: 'A single note.', now: 'All comments in one list with BCN’s checks. The creator receives one clean list from BCN.', why: 'The brand never writes to the creator directly.' }
      ]
    },
    {
      id: 'wrapup', label: '3 Campaign wrap-up', src: 'site/wrapup.html',
      before: { kind: 'none', caption: 'Today there is no end to a campaign for the brand: videos are spread across briefs.' },
      notes: [
        { n: 1, k: 'structure', t: 'The campaign has an end', was: 'It just stops showing as in progress.', now: 'A wrap-up page: what was made, in one place, with a list to download.', why: 'It is what the brand takes to its own team.' },
        { n: 2, k: 'ux', t: 'Three numbers', was: 'Not applicable.', now: 'Videos approved, creators, briefs.', why: 'The answer to “how did it go?”.' },
        { n: 3, k: 'ux', t: 'Every approved video, one list', was: 'Spread across briefs.', now: 'Creator, brief, platform, date approved and a link for each.', why: 'No hunting.' },
        { n: 4, k: 'trust', t: 'A view-only link', was: 'Not applicable.', now: 'Shows the approved videos and nothing else, and expires. No creator details, no money.', why: 'Share with a team without giving anyone a login.' }
      ]
    },
    {
      id: 'team', label: '4 Ask BCN, and your team', src: 'site/team.html',
      before: { kind: 'none', caption: 'Today a brand adds a brief itself to a campaign, and has one login.' },
      notes: [
        { n: 1, k: 'structure', t: 'BCN stays in control', was: 'A brand added briefs and could not add colleagues.', now: 'Both are requests that BCN answers.', why: 'Matches how you want brands to use the platform.' },
        { n: 2, k: 'ux', t: 'Ask for another brief', was: 'A brief form that adds straight to the campaign.', now: 'A short request. Nothing is added until BCN agrees.', why: 'Replaces “Add a brief”, which you may not want.' },
        { n: 3, k: 'ux', t: 'More than one login', was: 'One email per brand.', now: 'The brand lists colleagues. BCN creates and removes the logins.', why: 'Marketing teams are rarely one person. Only BCN adds or removes people.' }
      ]
    }
  ]
};
