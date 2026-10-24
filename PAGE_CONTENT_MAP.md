# Page Content & Feature Map

Every page in the app, what is written on it, and what works on it. Copy below is quoted from the source, not paraphrased, so this file is reviewable against the product without opening it.

Companion to [SITEMAP.md](./SITEMAP.md) (structure), [DESIGN_GUIDE.md](./DESIGN_GUIDE.md) (tokens and components), [RULES.md](./RULES.md) (what cannot change) and [DECISIONS.md](./DECISIONS.md) (why).

---

## Home

### `/`
`app/page.tsx`, `components/home/HomePage.tsx` and the `Landing*.tsx` sections beside it, `ContactForm.tsx`, `hero3d/*`

The blackcoffee network landing page, as two views behind the header's tabs. **Creator** (the default, `/`): hero, Never again, Brands, Creators (with Application to payout beside the pitch), Reel wall, Questions. **Brand** (`/?view=brand`): hero, Never again, Brands, Services, Process, Contact. The hero is shared; only its heading changes. `/for-brands` redirects to `/?view=brand#contact`.

**Copy**

| Where | Text |
|---|---|
| Header | Tabs "Creator / Brand / Login" / theme switch / "Apply", "Start a campaign" ("Contact us" at 860px and below) |
| Loader | "Loading reels", "Skip intro" |
| Hero, under the reel frame | Creator: "Shoot. / Get paid. / Skip the rest." (Bricolage Grotesque 800, last line orange); Brand: "Content that / sounds like / your customers." (same type, last line orange) / stats: "100+ Creators on the roster", "38 Brands worked with", "15 days To pay every creator" |
| Brands | "Brands that trust us to drive growth" / "A few of the teams we have worked with, from first launches to household names." |
| Services | "What we make for brands" / beside it, eyebrow "Services" and four numbered rows: 01 "UGC videos" — "Phone-first videos for Reels, Shorts, product pages and ads." / 02 "Creator partnerships" — "Creators who feature you on their own handles, picked for their audience." / 03 "Product seeding" — "Your product with the right creators. Shipping and follow-up on us." / 04 "UGC for paid ads" — "Ad-ready cuts, usage rights agreed upfront, cleared for Spark Ads." |
| Process | "How a campaign runs" (stacking cards) / "You approve at the stages that matter. Everything in between is on us." / Brief, Cast, Script and ship, Review, Deliver |
| Creators | "Creators, get paid to shoot." / "Join a roster we vet by hand. We bring the brands and the briefs, hold the client, and pay you directly." / beside it, "Application to payout" (below) |
| Contact | "Start a campaign." / "Tell us what you're launching. We'll come back with creator options and a plan for your first batch of content." / "Send enquiry", then "Enquiry sent." |
| Application to payout | 01 "You apply" — "Your handle, portfolio or links to your best work." / 02 "You go on the roster" — "Open briefs land here first — you decide which to chase." / 03 "A brief that fits lands" — "Only when the category, language and format are already yours" / 04 "You shoot, we hold the client" — "Scope, revisions and rights fixed before the camera comes out." / 05 "You're paid in fifteen days" — "You invoice us, not the brand." |
| Reel wall | "Shot on the roster." / "Real reels from real briefs, shot by creators on the network. There's a space on the wall for yours." / open card "Your reel, next." "Apply to the roster →" |
| Never again (Brand) | "With us, you never" / "Hunt for creators in DMs.", "Write the script yourself.", "Ship product to every creator.", "Check every draft yourself.", "Pay creators one by one." / "You just approve." |
| Never again (Creator) | "On the roster, you never" / "Chase an invoice.", "Haggle over your rate.", "Pitch brands in DMs.", "Argue about revisions.", "Wait months to get paid." / "You just shoot." |
| Questions | Five numbered cards, question and answer: "How long does the application take to review?" (usually 48 hours, a real person reviews), "When do I actually get paid?" (within 15 days of invoice), "Do I need professional equipment?" (no, briefs match your setup), "How fast do I need to turn a video around?" (what you set at application), "Does it cost anything to apply or join the roster?" (no) |
| Footer | "Ready when you are" / brew@blackcoffee.media (large; its letters jitter on hover) / "We bring the brands, the brief and the money. You bring the camera." / "Get started": "Apply to the roster", "Start a campaign" / "Find us": +91 99207 13935, blackcoffee.media / "© {year} Blackcoffee Media LLP", "Privacy", "Terms" |

**Features**
- Loader and hero are one 3D scene: the reel cards deal onto the loader page, centred on the screen, then the ring opens and the scene closes in to a rounded frame with the headline and stats below it. Nothing is written over the footage. The loader page is the theme inverted. Skippable (button, Escape, Tab), capped at 7 seconds, skipped under `prefers-reduced-motion`.
- The ring spins slowly, stops while the cursor is over it, and turns on a horizontal drag or sideways swipe. Selecting a card glides it to the centre and opens it in a player with sound, starting on the frame the card was showing: play and pause, seek, mute, previous and next, close (Escape, the close button or the backdrop). Space or K, M and the arrow keys work inside it. Closing shrinks the player back into the card.
- Every card inside the frame loops its silent preview. They start one at a time, centre first, once the ring has finished opening, because starting a video decoder is the expensive part, not the 3D; cards outside the frame never load. No clip appears twice on screen.
- **Reels:** put original videos in `media-source/reels/` (not committed, any size, 4K and HDR fine) and run `npm run reels` (needs ffmpeg). `scripts/compress-reels.mjs` writes a 720p WebM and MP4 for the player, a 6-second 432p silent preview of each for the ring, and a WebP poster into `public/media/reels/`, which the page picks up with no code change. The loader waits on posters and the previews of the cards in view when the ring settles (up to seven).
- Light and dark themes, following the system setting until someone picks one with the header switch; the choice is remembered in `localStorage`.
- Smooth scrolling (Lenis); header links glide to their section.
- Header tabs: Creator and Brand switch the view and start it at the top; Login opens `/login`. The active tab carries the accent colour and a thin underline. "Start a campaign" (header and footer) open the Brand view at the contact form; a brand section's hash on arrival (`#contact`, `#services`, `#process`, `#brands`) or `?view=brand` opens the Brand view. "Apply" hides at 960px and below; at 560px and below both buttons hide and the tabs sit beside the theme switch, which itself hides at 355px and below.
- Reel wall (Creator view): the reels from `public/media/reels/` in five staggered columns (three on tablets, two on phones) on the hero frame's warm panel, faded out at the top and bottom. Neighbouring columns drift in opposite directions as the page scrolls past. Each card loops its silent preview only while at least half of it is on screen, and its poster loads lazily. Hovering a card lifts it with an orange edge and dims the rest. One dashed, softly glowing card in the second column is left open, "Your reel, next.", and links to `/become-a-creator`. Under reduced motion nothing drifts, plays or glows. The hero's previews pause while the hero is scrolled off screen.
- Application to payout (Creator) and Services (Brand) share the numbered rows (LandingSteps): big title, short mono note right (hidden on phones), the row shifting on hover. Every creator step links to `/become-a-creator`; every service row glides to the contact form.
- How a campaign runs (Brand) and Questions (Creator) share the stacking cards (StackCards).
- Never again (both views, each with its own lines): each line is struck through in orange, left to right, as it scrolls into view, and fades to grey; a wrapped line gets a strike on each of its lines. Under reduced motion they arrive struck.
- Questions: the five cards pin under the header one after another and pile up with their tops showing as the page scrolls; every answer is always visible. The last card carries the hero frame's warm glow.
- The contact form's code loads when the browser goes idle after first paint, or when the section nears the screen, so the page never grows mid-scroll and anchor jumps land exactly.
- Client logos show in their own colours. Each is tagged with the background its artwork was made for (measured from its pixels); on the other theme it is flipped in lightness with its hues kept, so white wordmarks turn dark on the light theme and navy ones turn pale on the dark. Twelve show at a time and one cell cross-fades to the next brand every couple of seconds while the grid is on screen. Under reduced motion all 38 are laid out instead.
- **The contact form is email only.** It sends the enquiry to the two admin addresses with reply-to set to the brand, and a confirmation to the brand. It writes nothing to the database. Fields: name, brand name, brand email, website, phone (optional), what they need help with (one or more), monthly budget (optional), message (optional), plus a hidden honeypot. If the team's email cannot be sent (no `RESEND_API_KEY`, or Resend refuses it), the brand is told it didn't send and given the email address instead. Rate limited to five per ten minutes per IP.

---

## Become a creator

### `/become-a-creator`
`app/become-a-creator/page.tsx`, `components/roast/RoastStage.tsx`, `screens.tsx`

Ten stacked screens, in order:

| # | Screen | Copy |
|---|---|---|
| 1 | Cold open | "Ek minute." / "Form neeche hai. Pehle baat kar lete hain." |
| 2 | First cut | "You've shot 200 reels." swaps after 1.7s to "Total lifetime earnings: ₹0 and a protein bar." |
| 3 | The line | "Collab karte hain." / "Translation: free mein karwa lenge." |
| 4 | Meme beat | caption "200 reels. Zero rent paid by 'exposure.'" |
| 5 | Quiz | "How many brands replied last month?" Options: Zero, Ek-do, Bohot saare |
| 6 | The turn | "Here's what nobody tells you." / "Brands aren't short of creators. They're short of creators who deliver on time." |
| 7 | Meme beat | caption "Turnaround time: also a personality trait." |
| 8 | What we are | "So we made a list." then three staggered lines: "Paid briefs from real brands.", "We chase the invoice, not you.", "Fifty-something people on it. Not four lakh." |
| 9 | The bar | "We reject most people who apply." / "A list everyone's on is worth nothing to the brands paying for it." |
| 10 | The ask | "Toh? Ready ho?" with "Haan" and "Nahi" |

Quiz replies: Zero → "Thought so. Not your fault. You're pitching into a void." · Ek-do → "Two. Out of how many DMs?" · Bohot saare → "Achha? Toh yahan kya kar rahe ho?"

**Features**
- "Skip to application" link, fixed top right, always available.
- Keyboard navigation: arrows, space, escape (escape jumps to the application).
- Scroll-position progress bar along the bottom, hidden under `prefers-reduced-motion`.
- Lenis smooth scroll on the GSAP ticker, so reveals stay in sync with the scroll position. Never starts under reduced motion.
- **A screen reveals once and stays revealed.** Visibility used to be tied to a single active index, so screens faded back out as the next arrived.
- Motion per screen: character scramble (1), clip-path wipes (3, 6, 9), a cursor-following spotlight on every screen and brighter on 4 and 7, a magnetic "Haan", a cursor-dodging "Nahi" that settles after a capped number of dodges into "Theek hai. Dobara aana jab tayyar ho."
- Quiz options use the same `OptionTile` treatment as the form.
- Both meme slots render their typographic caption. No licensed image assets ship.
- Nothing here writes to the database.

### `/become-a-creator/apply`
`app/become-a-creator/apply/page.tsx`, `components/creator/RegisterWizard.tsx`, `SocialProfilesField.tsx`, `SampleLinksField.tsx`, `MemeBeat.tsx`

**Copy**
- Title "Lights, camera, apply." Footer "Already applied? Log in"
- Left rail: the five step names, then the beat.

| Step | Name | Beat | Fields |
|---|---|---|---|
| 1 | Naam & thikana | Card: "Har entry mein thoda drama hona chahiye." / "Scene 1: you, but main-character energy." | Full name, city, phone, email |
| 2 | Genre | Line: "Apna genre, apna swag. No copy-paste allowed." | Category (one), content styles (many) |
| 3 | Zubaan | Line: "Jitni zubaan, utna reach." | Languages (many) |
| 4 | Setup & speed | Line: "Setup chhota ho ya bada, speed hi hero hai." | Shoot setup, turnaround, rate band (one each) |
| 5 | Dikhao kaam | Card: "Ab dikhao asli talent. Links bhejo, drama nahi." / "This is the item number of your application." | Social profiles, sample links, review summary |

Review summary opens "Interval ho gaya. Last look before submit." and closes "A real person reviews this, usually within 48 hours. Track your status from the dashboard."

**Features**
- Two column layout: numbered step list and beat left, inputs right. Below 860px it stacks and the step list collapses to the current step, so it does not push the inputs below the fold.
- Category and content styles are read from `categories` and `content_styles`, never hardcoded.
- Languages render in their own script off `--font-indic`, with `dir="rtl"` on the Urdu label only.
- **Social profiles**: Instagram mandatory and first, with follower count beside it. "Add another profile" opens a menu of the platforms not yet used; picking one appends its input row and removes it from the menu; every added row can be removed, Instagram cannot.
- A pasted profile URL normalises down to a handle, so the same account entered two ways stores identically. Each platform validates against its own pattern.
- **Sample links** optional, up to three, added one at a time. Instagram reels are the expected case.
- Validation is react-hook-form in `onTouched` mode against the shared Zod schema: a field goes red when you leave it, then clears live as you fix it. "Aage badho" only advances if this step's fields pass.
- On submit: mints the auth user, signs the creator in, writes the record as `applied`, redirects to the dashboard. If any step fails the auth user is deleted rather than left orphaned.

---

## Creator portal

### `/login`
`app/login/page.tsx`, `components/home/LandingLogin.tsx`, `components/shared/UnifiedLoginForm.tsx`

The one login for creators, brands and the team, dressed as the landing page: same theme root and light/dark switch (the saved choice carries over), the wordmark bar with "← Back to site" (hidden on phones), and the form on the hero frame's warm panel. Which dashboard it lands on is decided server-side by the account.

**Copy**
- "Welcome / back." (hero type, second line orange)
- Email, Password (show/hide), "Log in →", "Forgot password?"
- "Not on the network yet? Apply as a creator or sign up as a brand."

### `/creator/login`
`app/creator/login/page.tsx`, `components/creator/LoginForm.tsx`

**Copy**: title "Wapas aa gaye." · "No password. We email you a link that signs you in." · footer "Not a partner yet? Apply here" · button "Send me a link", "Bhej rahe hain" while pending.

**Features**
- Sends a Supabase magic link over Resend. Will not create a user, so an address with no application behind it gets "Is email par koi application nahi mili. Pehle apply karo."
- Success: "Link bhej diya. Apna inbox dekho."

### `/creator/dashboard`
`app/creator/dashboard/page.tsx`, `components/shared/PendingStage.tsx`, `components/creator/StatusTracker.tsx`

**Copy**
- Applied and in review, the waiting stage: "Under review." / "A human is actually looking at it. Usually 48 hours." / "Submitted {date}, we'll email you the moment a human decides."
- Rejected: "This application wasn't approved this time. Reach out to the team for details."
- Approved: "Overview" / "Your application status."

**Features**
- A Server Component that branches on status. No sidebar or fake dashboard sits behind the waiting stage.
- Status tracker: Applied, In review, Approved.
- The waiting stage's cursor-repelling word escalates on idle: WAITING, STILL WAITING, SERIOUSLY, GO OUTSIDE.

### `/creator/profile`
`app/creator/profile/page.tsx`, `components/creator/ProfileEditor.tsx`

**Copy**: "Profile" / "What BCM sees when matching you to work."

**Features**
- Edits bio, availability, category, content styles, languages, social profiles, sample links.
- Uses the same `OptionTile` and the same `SocialProfilesField` as the application, not a second implementation.
- Anyone not yet approved is redirected to the dashboard.

### `/creator/payouts`
`app/creator/payouts/page.tsx`, `components/creator/PayoutDetailsForm.tsx`

**Copy**
- "Payout details" / "How BCM pays you."
- "BCM pays creators directly for the work it brings them. These details are needed before your first payout, and nothing is sent until you are approved and a job is complete."
- "Only you can read these. They are never shown on your profile and never shared with a brand."
- Status line reads either "Verified by BCM" or "Waiting on BCM to verify".

**Features**
- Bank or UPI toggle. Bank takes account holder name, account number, a confirm field that **refuses a paste**, and IFSC. UPI takes a UPI ID. PAN required either way.
- Once saved, a summary shows the account ending in four digits, the PAN ending in four, and the verification state.
- **The full numbers never come back to the browser**, so replacing details means entering them in full rather than editing a prefilled field.
- Anyone not yet approved is redirected to the dashboard.

---

## Admin

### `/admin/login`
`app/admin/login/page.tsx`, `components/admin/LoginForm.tsx`

**Copy**: title "Admin" · "Internal use. Only addresses in the admins table can sign in."

**Features**
- Same magic link as creators, redirecting to the approval queue. Admin is membership in the `admins` table, not a password. The old hardcoded `admin` / `blackcoffee2026` credential is gone.

### `/admin/creators`
`app/admin/creators/page.tsx`, `components/admin/CreatorQueue.tsx`

**Copy**: "Creator approvals" / "Approve and reject every creator on the roster." Empty state "Nothing here."

**Features**
- Pending / All tabs.
- Columns: creator, category, submitted, sample link count, status, action.
- Actions: "Start review" (on `applied` only), "Approve", "Reject". The database stamps `reviewed_at` and `reviewed_by`.
- Expandable row: contact, languages in their own script, content styles, social profiles, sample links.
- **Payout details are not readable here.** No admin policy exists on that table.
- A non-admin is redirected home, and would update zero rows even if they were not.

---

## `/auth/callback`

No UI. Exchanges the magic link's one-time token for a session cookie and forwards to the dashboard or the approval queue. A missing or expired token redirects to the creator login with an error flag.

---

## Known gaps

- `admin_notes` exists with admin-only RLS. Nothing writes to it yet.
- Both meme slots are typographic fallbacks. No licensed assets ship.
- No onboarding path for the roughly 100 creators BCM already manages. They should not be asked to fill in the application. Not built, not scheduled.
- `app/admin/login/page.tsx` still lays itself out with inline styles and raw px values, against the rule in RULES.md. It predates the rebuild and was not in scope.
