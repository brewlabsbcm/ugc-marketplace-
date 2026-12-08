/* blackcoffee network: platform overhaul prototype.
   Today screenshots: public pages from ugc.blackcoffee.media, portals from the
   same code run locally with [TEST] accounts, 13 November 2026. Real people's
   details in admin screenshots are blurred. */
window.SHELL = {
  client: { name: 'blackcoffee network', logo: '', subtitle: 'Platform overhaul: audit, prototype, plan' },
  domain: 'ugc.blackcoffee.media',

  kinds: { fix: 'Fix', security: 'Security', speed: 'Speed', ux: 'Ease of use', trust: 'Trust' },

  // Custom Next.js build: NATIVE means an existing component in the codebase.
  labels: {
    native: { tag: 'EXISTING', means: 'component already in the code', color: '#17683f' },
    custom: { tag: 'NEW CODE', means: 'built in this overhaul', color: '#b4530a' },
    app: { tag: 'SETTING', means: 'Supabase or Vercel setting', color: '#5b33b8' },
    todo: { tag: 'NEEDS INPUT', means: 'from BCN', color: '#a3231b' }
  },

  docs: [
    { id: 'brand', label: 'Design system', src: 'docs/brand.html' },
    { id: 'audit', label: 'Audit', src: 'docs/audit.html' },
    { id: 'plan', label: 'Build plan', src: 'docs/plan.html' },
    { id: 'questions', label: 'Questions', src: 'docs/questions.html' }
  ],

  pages: [
    {
      id: 'login', label: 'Log in', src: 'site/login.html',
      before: { kind: 'shot', name: 'login' },
      notes: [
        { n: 1, k: 'fix', t: 'One header on every public page',
          was: 'The landing, login and apply pages share one header. The privacy and terms pages use a different, dark one with “blackcoffee · creator network” in small type, and the 404 has none.',
          now: 'Every public page, including legal and 404, uses the landing header, fonts and light/dark theme.',
          why: 'A different header on the legal pages reads as a different company, at exactly the moment someone is deciding whether to trust BCN with their bank details.' },
        { n: 2, k: 'ux', t: 'One login page, not four',
          was: 'Four login pages with four designs: /login, /creator/login (serif title, password placeholder shown as dots so it looks pre-filled), /brand/login and /admin/login.',
          now: 'One page at /login for everyone. The old addresses redirect here, so emailed links keep working.',
          why: 'People don’t know which login is theirs. One page removes the question.' },
        { n: 3, k: 'fix', t: 'Brands can reset a forgotten password',
          was: '“Forgot password?” only works for approved creators. A brand that forgets its password has no way back in without emailing BCN.',
          now: 'The reset works for creators and brands, and gives the same reply whether or not the email has an account.',
          why: 'A locked-out brand is a support ticket and a stalled campaign.' },
        { n: 4, k: 'security', t: 'Logged-in people never see a login page',
          was: 'Only /admin/login sends a signed-in person away. A signed-in creator or brand can open /login, /brand/signup and the apply form, and a brand opening a creator page is sent to the creator login while still signed in.',
          now: 'The middleware knows each session’s role and sends it to its own home from any login, sign-up or other portal’s page.',
          why: 'This is the bug you reported. It also stops a signed-in brand accidentally applying as a creator.' },
        { n: 5, k: 'ux', t: 'Errors keep what was typed',
          was: 'Some forms clear their fields after a failed submit (React 19 resets forms that use a server action).',
          now: 'Every form keeps its values on error, shows the message under the field it is about, and confirms success with a toast.',
          why: 'Retyping a form after an error is the fastest way to lose a creator or a brand.' }
      ]
    },
    {
      id: 'apply', label: 'Creator apply', src: 'site/apply.html',
      before: { kind: 'shot', name: 'apply' },
      notes: [
        { n: 1, k: 'fix', t: 'Same header as the rest of the site', was: 'Already the landing header.', now: 'Unchanged.', why: 'Kept because it is right.' },
        { n: 2, k: 'ux', t: 'You can see how far you are',
          was: 'On a phone the five-step list collapses to “1 Name & location” with no count, so an applicant can’t tell how much is left.',
          now: '“Step 2 of 5” and a progress bar, the same on every screen size.',
          why: 'People finish forms they can see the end of.' },
        { n: 3, k: 'fix', t: 'Progress survives a crash or a closed tab',
          was: 'On 13 November two applicants hit a crash on this form (Safari and Chrome) and lost everything they had typed. The crash is fixed, but nothing saves progress.',
          now: 'Answers are saved on the device as they are typed and restored on return. Cleared after submitting.',
          why: 'An applicant who loses five steps of answers rarely starts again.' },
        { n: 4, k: 'ux', t: 'Dropdowns instead of walls of tiles',
          was: '12 category tiles, 9 style tiles and 14 language tiles fill the screen. Categories come from the database, but nothing in admin can change them.',
          now: 'One multi-select dropdown per list, with search and chips for what is chosen. Every list is managed in Admin › Settings › Lists.',
          why: 'Shorter form, and BCN can add a category without a developer.' },
        { n: 5, k: 'ux', t: 'Languages still in their own script', was: 'Tiles in each language’s script.', now: 'Same scripts, inside the dropdown, with “type to add” for anything missing.', why: 'Keeps the team’s rule and the respect it shows.' },
        { n: 6, k: 'security', t: 'No live check for registered emails',
          was: 'Leaving step 1 checks the email against every admin, brand and creator in the database and says “This email is already registered”. Anyone can test about 20 addresses per 10 minutes, admin emails included.',
          now: 'Checked once on submit. If the email is taken, the page says the same as for a new one, and the owner of that email gets an email with a login link.',
          why: 'This is the second issue you reported. It stops strangers from finding out who works with BCN.' }
      ]
    },
    {
      id: 'creator-home', label: 'Creator home', src: 'site/creator-home.html',
      before: { kind: 'shot', name: 'creatorhome' },
      notes: [
        { n: 1, k: 'ux', t: 'One shell for all three portals',
          was: 'Creator, brand and admin each style their own sidebar; admin’s background stops at the bottom of the first screen on long pages.',
          now: 'One DashboardShell: same sidebar, same navigation counts, full height, with who is signed in at the bottom.',
          why: 'Moving between portals, the team sees one product.' },
        { n: 2, k: 'ux', t: 'A real phone layout',
          was: 'On a phone the sidebar becomes a block about 350px tall at the top of every page: logo, a wrapped row of links, the email address and log out.',
          now: 'A 56px top bar and four tabs at the bottom, within thumb reach. Content starts at the top of the screen.',
          why: 'Most creators will only ever open this on a phone.' },
        { n: 3, k: 'ux', t: 'The next step stays first', was: 'Already shows what to do next.', now: 'Kept, with the due date next to the button.', why: 'It is the best part of the portal today.' },
        { n: 4, k: 'ux', t: 'Numbers you can tap', was: 'Three stat tiles that do nothing when tapped.', now: 'Each tile opens the list it counts. Adds what has been paid.', why: 'A number that can’t be acted on is decoration.' },
        { n: 5, k: 'ux', t: 'Creators can message BCN',
          was: 'Brands have a message thread with BCN on each brief. Creators have no way to ask a question inside the platform.',
          now: 'A thread on each campaign, the same as brands have, landing in Admin › Inbox.',
          why: 'Questions go to WhatsApp today, where nobody else on the team can see them.' }
      ]
    },
    {
      id: 'creator-profile', label: 'Creator profile', src: 'site/creator-profile.html',
      before: { kind: 'shot', name: 'creatorprofile' },
      notes: [
        { n: 1, k: 'ux', t: 'Four short tabs, not one long page',
          was: 'Profile, bank details and shipping address are one page about 11,000 pixels tall on a phone, with three separate Save buttons.',
          now: 'Profile, Payout details, Shipping address and Account as tabs. The tab is in the URL.',
          why: 'Each task fits on a screen, and nobody saves the wrong section.' },
        { n: 2, k: 'fix', t: 'Categories saved in one place',
          was: 'The profile saves one category on the creator row while admin reads a separate list of categories, so the two drift apart.',
          now: 'Both read and write the same list. Up to three, from a dropdown.',
          why: 'Admin filters show the creator’s real categories.' },
        { n: 3, k: 'fix', t: 'Saving can’t wipe social profiles',
          was: 'Saving deletes every social profile and sample link, then adds them back. If adding fails, the creator loses them all. The follower count has no label.',
          now: 'One database transaction: everything saves or nothing changes. Every field labelled.',
          why: 'A creator who loses their Instagram handle disappears from BCN’s searches.' },
        { n: 4, k: 'ux', t: 'One save bar that tells you it worked', was: 'Save buttons with no confirmation except a small line of text.', now: 'A sticky bar that appears when something changed, a toast when it is saved, and a warning before leaving with unsaved changes.', why: 'People should never wonder whether it saved.' }
      ]
    },
    {
      id: 'brand-brief', label: 'Brand new brief', src: 'site/brand-brief.html',
      before: { kind: 'shot', name: 'brandnewbrief' },
      notes: [
        { n: 1, k: 'ux', t: 'A way back', was: 'No back link: the only way out is the sidebar or Cancel at the very bottom.', now: 'A back link to Briefs at the top of every inner page, returning to the list as it was.', why: 'People should always know how to get back.' },
        { n: 2, k: 'ux', t: 'Fields side by side on desktop', was: 'Every field full width, one under another, so the form is long on every screen.', now: 'Short fields in pairs on desktop, one column on phones.', why: 'Half the scrolling for the same questions.' },
        { n: 3, k: 'ux', t: 'Two dropdowns replace 14 checkboxes',
          was: '“Preferred content format” is 6 checkboxes and “Required platform” is 8.',
          now: 'Two multi-select dropdowns, side by side.',
          why: 'This is the example you gave. It is the same component used everywhere a list is picked.' },
        { n: 4, k: 'fix', t: 'Follows the team’s own rules', was: 'The attach box has a dashed border, and the title placeholder uses an em dash. RULES.md forbids both.', now: 'A solid box listing each file with a remove button; plain punctuation.', why: 'Small, but these are what make a product look unfinished.' },
        { n: 5, k: 'ux', t: 'Drafts save themselves', was: 'Save draft and Send at the bottom; an error can leave the brand unsure what was kept.', now: 'Actions stay in view, the draft saves as they type, and a toast confirms each step.', why: 'A brief is the brand’s first real use of the platform.' }
      ]
    },
    {
      id: 'admin-creators', label: 'Admin creators', src: 'site/admin-creators.html',
      before: { kind: 'shot', name: 'admincreators' },
      notes: [
        { n: 1, k: 'ux', t: 'Counts on the sidebar and the right name', was: 'The sidebar shows “BCN” for whoever is signed in, and no counts.', now: 'The person’s own name and role, and a count beside anything waiting.', why: 'The team sees what needs them without opening every page.' },
        { n: 2, k: 'ux', t: 'A menu on phones', was: 'On a phone the admin sidebar becomes a block about 650px tall above every page.', now: 'A top bar with a menu button and search. The menu slides in.', why: 'Admin gets checked on the go.' },
        { n: 3, k: 'ux', t: 'The roster gap in plain sight',
          was: '“Applications” and “All creators” tabs in monospace capitals. 90 of 93 creators were imported and can’t log in; nothing shows it.',
          now: 'Sentence-case tabs with counts, including “Not on the platform yet”, so inviting them is one click.',
          why: 'The platform is only complete once the roster is actually on it.' },
        { n: 4, k: 'fix', t: 'Filters survive Back',
          was: 'Tab, search and filters are kept only in the page’s memory. Open a creator, press Back, and you are on “Applications” with every filter gone.',
          now: 'Every filter writes itself into the address (shown above the table), so Back, refresh and a shared link all keep them.',
          why: 'This is the issue you reported. It applies to every list in admin.' },
        { n: 5, k: 'fix', t: 'Tables work on a phone', was: 'Tables hide their overflow, so on a phone the right-hand columns, including the actions, are cut off with no way to scroll.', now: 'Under 760px each row becomes a card with every field labelled.', why: 'Nothing should be unreachable on a phone.' },
        { n: 6, k: 'ux', t: 'Login state per creator', was: 'Nothing shows whether a creator can actually log in.', now: 'A Login column: Active, Invite sent, No email on file, Blocked.', why: 'The team can see who still needs chasing.' }
      ]
    },
    {
      id: 'admin-lists', label: 'Admin lists', src: 'site/admin-lists.html',
      before: { kind: 'none', caption: 'No page like this exists today. Categories and content styles live in the database but can only be changed with SQL; languages, equipment, turnaround, gender and age group are written into the code.' },
      notes: [
        { n: 1, k: 'ux', t: 'Settings in tabs', was: 'One Settings page with your account and, for owners, the team and a health summary.', now: 'Tabs: Your account, Team, Lists. System health gets its own page.', why: 'Each setting has one obvious home.' },
        { n: 2, k: 'ux', t: 'Every list in one place', was: 'Changing a category needs a developer.', now: 'Seven lists, each editable by owners: categories, styles, languages, equipment, turnaround, formats, platforms.', why: 'You asked for categories to come from admin. This does it for every list.' },
        { n: 3, k: 'trust', t: 'Hide, never delete', was: 'n/a', now: 'Drag to reorder, rename in place, switch off to hide. Old records keep their label.', why: 'Deleting a category would break every creator and brief that uses it.' },
        { n: 4, k: 'ux', t: 'Added in seconds', was: 'n/a', now: 'Type a name, Add, and it shows on every form straight away.', why: 'New verticals come up with new brands.' }
      ]
    },
    {
      id: 'admin-health', label: 'System health', src: 'site/admin-health.html',
      before: { kind: 'shot', name: 'adminhealth' },
      notes: [
        { n: 1, k: 'trust', t: 'One answer at the top', was: 'A list of checks, mostly “migration applied” items, with no overall answer.', now: '“Working, 2 things need attention”, when it was checked, from where, and which build is live.', why: 'An owner should know in two seconds whether anything is wrong.' },
        { n: 2, k: 'trust', t: 'Every service, tested live', was: 'Checks that config values exist, not that the services answer.', now: 'Each service is called: database round trip, logins, storage, email delivery, Slack, rate limiter, the daily clean-up job.', why: 'A set API key that has been revoked still looks fine today.' },
        { n: 3, k: 'trust', t: 'The handoffs between BCN, brands and creators',
          was: 'Nothing shows where people get stuck. Today 90 creators can’t log in, 3 brands never set a password and 11 finished creators are waiting to be paid, and none of it is visible.',
          now: 'Each journey step by step, with how many are stuck and a link to them.',
          why: 'This is the “connections between all three users” you asked for: it shows the business working, not just the servers.' },
        { n: 4, k: 'security', t: 'Proof that access rules hold', was: 'Security checks read the database settings.', now: 'Probes run as a visitor, a test brand and a test creator, and confirm each one sees only what it should.', why: 'Checks the actual rule, not just that it is switched on.' },
        { n: 5, k: 'fix', t: 'Errors with context', was: 'Two crashes from today still open, with no sign they were already fixed.', now: 'Each error shows the page, browser, who it happened to, and the build that fixed it.', why: 'The team spends time on what is actually broken.' }
      ]
    },
    {
      id: 'not-found', label: '404', src: 'site/not-found.html',
      before: { kind: 'shot', name: 'notfound' },
      notes: [
        { n: 1, k: 'fix', t: 'Header on the 404', was: 'Next.js’s default: “404 | This page could not be found.” on a blank white page. No logo, no way out.', now: 'The site header and footer.', why: 'A dead end still belongs to the brand.' },
        { n: 2, k: 'ux', t: 'Says what happened, kindly', was: 'Technical wording.', now: '“This page isn’t here.” and why that usually happens.', why: 'People assume they broke something.' },
        { n: 3, k: 'ux', t: 'Two ways forward', was: 'None.', now: 'Your home (by role, if signed in) and the main site. Inside a portal, the 404 shows in that portal’s shell.', why: 'Nobody should need the browser’s Back button to recover.' },
        { n: 4, k: 'trust', t: 'A human to write to', was: 'None.', now: 'BCN’s contact email.', why: 'If they’re stuck, they can reach someone.' }
      ]
    },
    {
      id: 'legal', label: 'Privacy', src: 'site/legal.html',
      before: { kind: 'shot', name: 'privacy' },
      notes: [
        { n: 1, k: 'fix', t: 'The same header as everywhere else', was: 'A dark page with a different header, different fonts and the gold colour from an older version of the brand.', now: 'Rendered inside the landing theme, with its header and footer.', why: 'This is the header mismatch you reported.' },
        { n: 2, k: 'trust', t: 'The name it actually trades under', was: 'Titled “Blackcoffee Creator Network”, while the site says “blackcoffee network”.', now: 'blackcoffee network everywhere, with Black Coffee Media LLP as the legal entity.', why: 'One name, everywhere.' },
        { n: 3, k: 'ux', t: 'A contents list', was: 'A very long page with no way to jump to a section.', now: 'Contents at the top, linking to each section.', why: 'People come to a policy for one answer.' },
        { n: 4, k: 'trust', t: 'Says what the platform really does',
          was: 'Describes Instagram and YouTube account connections through their APIs, Google Analytics, Meta Pixel and LinkedIn Insight Tag, Aadhaar collection, and brands paying creators directly. None of it exists.',
          now: 'Lists what is actually collected, that bank and PAN numbers are encrypted, who can see them, and how long logs are kept.',
          why: 'A privacy policy that describes tracking you don’t do is a legal problem, not a design one. Needs a lawyer’s read before it goes live.' }
      ]
    }
  ]
};
