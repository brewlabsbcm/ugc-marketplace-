# BCN flows: every screen and flow, panel by panel

Date: 2026-12-08. Branch: audit/cleanup. Source: the code, traced screen by screen (docs/audit/work/wiring-audit.md), plus the old prototypes in the project folder. Where the docs and the code disagree, the code is shown. Not verified: anything that depends on the live database, Vercel, Meta, Resend or Slack settings, and how pages look in a browser.

The same content is in the wireframe page docs/audit/flows/BCN-Flows.html (open it in a browser: it shows the screens as low-fidelity wireframes).

## How to read the diagrams

![legend](img/legend.png)

Every box is a step and says who acts (Public, Creator, Brand, Admin, System). Every arrow is a hand-off and carries three facts: the status change, who is told, and what it unlocks next. Its colour and its tag say whether the hand-off is built:

- **Wired**: every hop exists in the code.
- **Partial**: it works, but something that should follow does not, or a check is missing.
- **Not wired**: the next step is expected and does not happen.
- **Missing**: not built at all. Grey boxes marked NOT BUILT are things that should exist and do not.

Screens are labelled Working end to end, Partial, UI only, Broken or Missing. No screen was found Broken or UI only.

## Public panel

Anyone without a login: landing page, brand enquiry, creator application, login.

### Screens

| ID | Screen | Route | State | Who | Notes |
|---|---|---|---|---|---|
| P1 | Landing, creator view | / | Working end to end | - | Static page. Reels come from public/media/reels, not from a database. [Decision] The three numbers are typed into the page, and the logo folder holds 34 brands, not 38. Source them from data or remove them? (D11) |
| P2 | Landing, brand view + enquiry | /brands | Working end to end | - | Saves a lead, emails the owners, sends the brand a copy. Honeypot plus 5 per 10 minutes per address. [Decision] Add a CAPTCHA (Cloudflare Turnstile)? Today anyone can make BCN email any address, 5 times per 10 minutes. (SV-03) |
| P3 | Creator application | /become-a-creator/apply | Working end to end | - | Creates a login and a creator row (status applied), emails the creator, Slack to the team. Form deliberately unchanged on your instruction of 14 Nov. [Decision] Instagram verify is hidden until Meta approves the app. Is approval done? Not verified. |
| P4 | Log in (all roles) | /login | Working end to end | - | One page for creators, brands and staff. Staff get a second step with an emailed code. [Decision] Keep the 'Request access' link for brands? Your decision says brands come only from admin. (D1) |
| P5 | Staff code step | /login (second step) | Working end to end | Staff | 12 hour cookie after the code. A reset of a staff password does not end older sessions (SV-06). [Decision] The code is in the email subject, so it is logged. Move it to the body and skip logging? (SV-02) |
| P6 | Brand sign-up | /brand/signup | Working end to end | - | Creates an INACTIVE brand and an auth user. Slack to the team. Brand waits until BCN switches it on. [Decision] Contradicts 'brand accounts are created only from admin'. Remove the page? (D1) |
| P7 | Forgot and reset password | /forgot-password, /reset-password | Working end to end | - | Link only goes to approved accounts. Staff use their invite link instead. |
| P8 | Privacy and terms | /privacy, /terms | Partial | - | [Decision] Text describes features that do not exist and needs a lawyer pass (PLATFORM_REVIEW). Who owns this? |
| P9 | Instagram data deletion | /instagram-data-deletion | Working end to end | - | Required by Meta. Real deletion exists only for Instagram data, not for the rest of a creator's data (DU-12). |

### Flows

#### PF1. Brand enquiry to brand account

![PF1](img/PF1.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Brand sends enquiry | Lead saved | Wired | lead = new | owners and the brand (email) | item in To-do |
| Lead saved | Lead shows in To-do | Wired | none | admin sees it on next visit | follow-up |
| Lead shows in To-do | Marks contacted or closed | Wired | new > contacted/closed | nobody | nothing else unlocks |
| Marks contacted or closed | Re-types brand by hand | Not wired | no link lead to brand | nobody | staff copy every field |
| Re-types brand by hand | Brand created, link sent | Wired | brand = active | brand (set-password email) | brand can sign in |
| Lead shows in To-do | Create brand from lead | Missing | lead > brand | - | would save the re-typing |

Note: Spam protection: honeypot and 5 per 10 minutes per address. No CAPTCHA.

#### PF2. Creator applies and gets in

![PF2](img/PF2.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Fills 5-step application | Login and creator created | Wired | creator = applied | creator (email), team (Slack) | queue item |
| Login and creator created | Reviews in Creators queue | Wired | none | - | admin reviews |
| Reviews in Creators queue | Approves | Wired | applied > approved | creator (password link) | creator can set password |
| Approves | Sets password from email | Wired | password set | - | agreement gate |
| Sets password from email | Accepts platform agreement | Wired | agreement accepted | - | portal opens |
| Reviews in Creators queue | Rejects | Wired | applied > rejected | nobody (decided) | creator stays out |
| Accepts platform agreement | Dashboard: get ready | Wired | none | - | find work needs bank and address |

Note: Instagram verify on the form is Partial: it needs Meta app approval and keys (not verified).

#### PF3. Brand self-signup (outside your decision)

![PF3](img/PF3.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Brand signs up | Inactive brand created | Wired | brand = inactive | team (Slack) | To-do item |
| Inactive brand created | Switches brand to active | Wired | none | - | admin decides |
| Switches brand to active | Sets password from link | Wired | inactive > active | brand (email with link) | portal access |

Note: Works, but your decision says brand accounts come only from admin. Decision D1.

#### PF4. Forgot and reset password

![PF4](img/PF4.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Enters email | Reset link emailed | Wired | none | account owner (email) | link valid for a short time |
| Reset link emailed | Opens link, sets new password | Wired | password changed | - | sign in on /login |

Note: Admin staff use a different path: invite link plus emailed code.

## Creator panel

Approved creators: find work, offers, agreement, delivery, invoice, profile. Pay and the brand's side are never shown.

### Screens

| ID | Screen | Route | State | Who | Notes |
|---|---|---|---|---|---|
| C1 | Application in review | /creator/waiting | Working end to end | - | Applied, in review and rejected creators cannot enter the portal. Rejection sends no email (decided). [Decision] Meme placeholders: keep or drop? |
| C2 | Create password, agreement | /creator/create-password, /creator/agreement | Working end to end | - | Both are enforced by requireCreator before any portal page opens. |
| C3 | Home | /creator/dashboard | Working end to end | - | 'Get ready' checklist. Bank and address are needed before invoicing. |
| C4 | Find work | /creator/opportunities | Working end to end | - | Only open, live briefs in the creator's category. Budget is the creator budget, never the brand price. |
| C5 | Brief detail and apply | /creator/opportunities/[id] | Working end to end | - | A suggested fee needs a reason. Blocked when brief is closed, past deadline or a deal already exists. [Decision] A creator can post a suggested fee on a fixed-fee brief by calling the database directly. Add a DB check. (DB-08) |
| C6 | Offers | /creator/offers | Working end to end | - | Accept runs one database function (accept_deal). Counter needs a reason. [Decision] Offers expire after 48 hours with no message to anyone. Tell the creator and BCN? (D13) |
| C7 | My work | /creator/briefs | Working end to end | - | Stage is computed from agreement, shipping, script and video state (lib/journeyStage.ts). |
| C8 | One brief | /creator/briefs/[id] | Partial | - | Videos are pasted links, not uploaded files. After approval the creator can still edit the link. [Decision] Host the files (Supabase Storage or Cloudflare Stream)? Your stack names Stream, the code has none. (D3) |
| C9 | Campaign overview | /creator/campaigns/[id] | Working end to end | - | [Decision] Overlaps C8 (two pages for one job). Merge? (D12) |
| C10 | Approved work | /creator/videos | Working end to end | - | - |
| C11 | Earnings | /creator/earnings | Working end to end | - | [Decision] No TDS and no financial-year view. Parked on 30 Nov. Needed for launch? (Q-TDS) |
| C12 | Invoices | /creator/invoices | Working end to end | - | Invoice is built by the platform. Send button unlocks only when every check passes (database enforces). After BCN returns it, the creator fixes and resends. |
| C13 | Profile | /creator/profile | Working end to end | - | Bank and PAN are saved encrypted, only if PAYOUT_ENCRYPTION_KEY is set in production (not verified) (SV-01). [Decision] A creator can edit bank details directly in the database without the 'bank changed' flag. Add a DB trigger. (DB-03) |
| C14 | Settings | /creator/settings | Partial | - | [Decision] Closing the account has no checks for agreed work, open offers or unpaid invoices, and BCN is not told. Block and notify? (D5) |

### Flows

#### CF1. Find work and apply

![CF1](img/CF1.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Opens Find work | Applies | Wired | none | - | apply form (checks live, deadline, no deal) |
| Applies | Application saved | Wired | application = pending | team (Slack) | applicant list |
| Application saved | Sees it under Applicants | Wired | none | - | admin decides |
| Sees it under Applicants | Accepts at their price | Wired | deal agreed | creator (email) | agreement step |
| Sees it under Applicants | Turns down | Wired | pending > declined | creator (email) | slot stays open |

#### CF2. Offer, counter, accept or decline

![CF2](img/CF2.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Sends offer | Sees offer | Wired | offer = offered | creator (email) | creator can answer |
| Sees offer | Accepts | Partial | offered > accepted | team (Slack only) | BCN must then send the agreement; no email prompts it |
| Sees offer | Suggests a fee | Wired | offered > countered | team (Slack, To-do) | admin answers |
| Suggests a fee | Answers the counter | Wired | answer recorded | creator (email) | deal agreed or new offer |
| Answers the counter | Offer expires | Not wired | offered > expired | nobody | slot freed silently |

Note: A creator's counter also expires in 48 hours if BCN is slow.

#### CF3. Agreement

![CF3](img/CF3.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Sends agreement | Gets email, downloads | Partial | agreement sent | creator (email) | creator can sign (no check that the deal is accepted) |
| Gets email, downloads | Uploads signed copy | Wired | signed copy stored | team (Slack, To-do) | admin check |
| Uploads signed copy | Checks signed copy | Wired | none | - | - |
| Checks signed copy | Accepts | Wired | agreement received | creator (script email) | script, shipping, video upload |
| Checks signed copy | Asks for a new copy | Partial | feedback saved | nobody by email (decided) | creator uploads again |

#### CF4. Shipping and script

![CF4](img/CF4.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Enters product and tracking | Gets shipped email | Partial | shipped | creator (email) | no check that agreement is signed or deal agreed |
| Gets shipped email | Marks delivered | Partial | delivered | nobody (no email) | due date reminders start |
| Marks delivered | Sees script link | Wired | script shared | creator (email, first time) | video upload |
| Sees script link | Flags product returned | Partial | returned date | nobody | nothing follows |

#### CF5. Video delivery, review and revisions

![CF5](img/CF5.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Pastes video link | Video waiting for BCN | Partial | pending_admin | brand (email), team (Slack) | link, not a file: creator can still edit or delete it |
| Video waiting for BCN | Approves | Wired | pending > approved | creator (email); brand NOT told | invoice step, completion |
| Video waiting for BCN | Asks for changes | Wired | pending > rejected | creator (email) | revision loop |
| Asks for changes | Resubmits | Wired | rejected > pending_admin | team (Slack) | BCN reviews again |
| Pastes video link | Upload a file | Missing | file stored | - | approved finals kept safe |

Note: No limit on revision rounds. Brand sees the video on submit and may comment but cannot approve.

#### CF6. Invoice and payment

![CF6](img/CF6.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Invoice unlocks | Sends invoice | Wired | ready to invoice | creator (email) | send button |
| Sends invoice | Check and pay | Wired | invoice = sent | team (Slack, To-do) | payments screen |
| Check and pay | Gets paid email | Wired | sent > paid (DB) | creator (email with UTR) | campaign can complete |
| Check and pay | Returns invoice | Wired | sent > returned | creator (email) | creator edits |
| Returns invoice | Fixes and resends | Wired | returned > sent | team (Slack) | check again |

Note: Any team member can record payments and return invoices today (no finance role).

#### CF7. Close own account

![CF7](img/CF7.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Clicks Close account | Login blocked | Not wired | approved > rejected | nobody | no check for agreed work, offers or unpaid invoice |
| Login blocked | Is told, handles live deals | Missing | - | team should be told | campaign blocked from completing |

Note: Finding WR-03.

#### CF8. Messages with BCN

![CF8](img/CF8.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Writes on a campaign | Replies | Partial | message saved | team: how it is shown is Not verified | - |
| Replies | Reads reply | Wired | none | creator (email) | - |

## Brand panel

Brands created by BCN: their campaigns, requests, creator approvals, videos. Never fees, budgets or margin.

### Screens

| ID | Screen | Route | State | Who | Notes |
|---|---|---|---|---|---|
| B1 | Create password | /brand/create-password | Working end to end | - | [Decision] The portal does not require this step. A brand can open the link and skip it. (WR-21) |
| B2 | Campaigns | /brand/campaigns | Working end to end | - | Never shows fees, budgets or margin. Counts only. |
| B3 | Campaign | /brand/campaigns/[id] | Working end to end | - | - |
| B4 | New brief | /brand/briefs/new | Working end to end | - | Sending creates a request. A database trigger creates a 'requested' campaign. BCN accepts, sends back or declines. [Decision] Brand has no field for usage rights, duration or exclusivity. Add them? (D4) |
| B5 | Brief page | /brand/briefs/[id] | Working end to end | - | Brand sees a video as soon as the creator submits. It can comment, not approve. [Decision] The brand is not told when BCN approves a video or replies to a comment. Add emails? (D6) |
| B6 | Edit brief | /brand/briefs/[id]/edit | Working end to end | - | Open only for draft or pending briefs. |
| B7 | Approvals | /brand/approvals | Working end to end | - | BCN decides per creator whether the brand approves first. A 'no' holds that creator's offers. [Decision] After a yes, BCN still sends the offer by hand. Send automatically? (D16) |
| B8 | Videos | /brand/videos | Working end to end | - | Comment goes to BCN by Slack and the timeline. BCN passes it to the creator by hand. |
| B9 | Settings | /brand/settings | Partial | - | [Decision] Password is the only setting. Company details, contact edit, email switches (from your prototype) are missing. Build? (D17) |

### Flows

#### BF1. First sign-in

![BF1](img/BF1.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Creates brand | Gets set-password email | Wired | brand created | brand (email) | link |
| Gets set-password email | Sets password | Partial | password_set_at | - | portal (a brand can skip this step; WR-21) |

#### BF2. Request a campaign or brief

![BF2](img/BF2.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Fills new brief | Request created | Wired | draft > pending | brand (email), team (Slack) | request in To-do |
| Request created | Reviews request | Wired | none | - | admin reviews |
| Reviews request | Accepts | Wired | pending > approved | brand (email) | casting step |
| Reviews request | Sends back with note | Wired | pending > draft + note | brand (email) | brand edits and resends |
| Reviews request | Declines with reason | Wired | pending > declined | brand (email) | closed |

Note: Making a requested campaign live without accepting a brief tells the brand nothing.

#### BF3. Approve creator profiles (optional)

![BF3](img/BF3.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Asks brand to approve | Sees profile on Approvals | Wired | approval = pending | brand (email) | offers held for that creator |
| Sees profile on Approvals | Approves or asks for changes | Wired | pending > approved | team (Slack, To-do) | send_offer item |
| Approves or asks for changes | Sends offers by hand | Partial | none | - | offers are not sent automatically after a yes |

#### BF4. Watch and comment on videos

![BF4](img/BF4.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Submits video | Opens Videos, comments | Wired | brand sees on submit | brand (email) | comment box |
| Opens Videos, comments | Sees comment | Wired | comment saved | team (Slack, timeline) | admin reads |
| Sees comment | Passes it to the creator | Partial | none | creator only if admin writes | revision request is manual |
| Passes it to the creator | Approves video | Wired | approved | creator (email) | invoice step |
| Approves video | Is told it is approved | Not wired | - | brand NOT told | brand sees it on next visit only |

Note: BCN replies on a comment are not notified to the brand either.

#### BF5. Campaign changes the brand is not told about

![BF5](img/BF5.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Pauses, completes, reopens, cancels | Sees new status | Not wired | campaign status | brand: only for a cancelled pending request | - |
| Sees new status | Email on key events | Missing | - | brand | decision D6 |

## Admin panel

BCN staff. Two roles today (owner, team). The four roles you decided are not built yet.

### Screens

| ID | Screen | Route | State | Who | Notes |
|---|---|---|---|---|---|
| A1 | Home | /admin/dashboard | Working end to end | Owner + Team | - |
| A2 | To do | /admin/inbox | Working end to end | Owner + Team | 21 kinds, all derived live from data (nothing is stored). [Decision] Not stored means no assignment, no 'done by' and no history. Fine, or add stored tasks? (D18) |
| A3 | Creators | /admin/creators | Working end to end | Owner + Team | Roster paging is done in the browser, not the database (REBUILD_STATUS). [Decision] Rejecting or closing an approved creator with live deals has no check. Add one? (WR-10) |
| A4 | Creator profile and edit | /admin/creators/[id], /edit | Working end to end | Owner + Team (bank: owner) | Team does not see bank, PAN or GSTIN. Owners do. Values are decrypted for display. |
| A5 | Brands | /admin/brands, /new, /[id] | Working end to end | Owner + Team | Only place a brand account should be made. Self-signup (P6) also lands here as 'inactive'. |
| A6 | Leads | /admin/leads | Partial | Owner + Team | [Decision] No 'Create brand from this lead' button, so staff retype it. Build it? (D7) [Decision] Team sees budgets, the code elsewhere treats budgets as owner-only. Who sees budgets? (SV-07) |
| A7 | Campaigns | /admin/campaigns | Working end to end | Owner + Team | - |
| A8 | Campaign hub | /admin/campaigns/[id] | Working end to end | Owner + Team | Complete needs an agreed deal and zero blockers (unpaid, unapproved, open offers). Cancel only before anyone agreed. The database enforces both. [Decision] Brand and creators are not told on pause, complete, reopen. Tell them? (D6) |
| A9 | Brief page | /admin/brands/[id]/briefs/[briefId] | Working end to end | Owner + Team | The creators sheet is the one place a deal is followed from offer to completion. [Decision] Agreement can be sent before the deal is accepted, and shipping has no order rules. Add guards. (WR-10) |
| A10 | Add creators and offers | /admin/campaigns/[id]/briefs/[briefId]/creators | Working end to end | Owner + Team | Blocks creators with no login, an invoice already, or a brand approval pending. Offers are sent from here; applicants are answered from the Offers panel. |
| A11 | Payments | /admin/payments | Working end to end | Owner + Team | Warns when a bank detail changed in the last 30 days. Payment must equal invoice total. UTR is recorded. [Decision] Today any team member can record payments. Limit to founders and HR/finance? (D2) |
| A12 | Videos | /admin/videos | Working end to end | Owner + Team | Review also happens inside the brief page (A9). |
| A13 | Settings, lists | /admin/settings, /lists | Working end to end | Owner + Team | - |
| A14 | Team | /admin/settings/team | Partial | Owner only | [Decision] Two roles only. Your four roles (owner, founder, HR with finance, executor) are not built. Decision D2. |
| A15 | System health | /admin/settings/health | Working end to end | Owner only | Also checks that anonymous visitors cannot read private tables. Health checks stop at migration 0052, so 0053 to 0063 are not covered (DB-14). |
| A16 | Search | /admin (top bar) | Working end to end | Owner + Team | - |
| A17 | Older screens | /admin/briefs, /briefs/requests, /finance, /action-required | Partial | Owner + Team | [Decision] Delete these once a real journey test passes? (D12) |

### Flows

#### AF1. Admin sign-in and staff invites

![AF1](img/AF1.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Email + password | 6-digit code emailed | Wired | none | staff (email) | code step |
| 6-digit code emailed | Enters code | Wired | session created | - | admin portal |
| Enters code | Owner adds staff | Wired | staff row | staff (invite email) | invite |
| Owner adds staff | Staff set password | Wired | password set | - | sign in |
| Enters code | Sign-in alert to owners | Missing | - | owners | SV-05 |

Note: A password reset does not end existing sessions (SV-06).

#### AF2. Build a campaign and cast creators

![AF2](img/AF2.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Creates campaign | Accepts or writes brief | Wired | campaign = live | brand: not told (P) | brief step |
| Accepts or writes brief | Adds creators | Wired | brief approved | brand (email) | creators step |
| Adds creators | Sends offers | Wired | offers: offered | creator (email) | creator answers |
| Sends offers | Answers (see CF2, CF1) | Wired | - | - | - |
| Answers (see CF2, CF1) | Brief fills, applications close | Wired | slots full | waiting applicants stay until closed | agreements |

Note: Offers are blocked for creators with no login, an invoice already, or a brand approval pending.

#### AF3. Complete a campaign

![AF3](img/AF3.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Completes campaign | Briefs close, waiting applicants declined | Wired | live > completed | waiting applicants (email) | reopen possible |
| Briefs close, waiting applicants declined | Brand and creators told | Not wired | - | brand and creators NOT told | they see it on next visit |

Note: Blockers are checked in the database: unpaid creators, unapproved videos, open offers (0063 campaign_blockers).

#### AF3b. Pause, cancel and drop a creator

![AF3b](img/AF3b.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Campaign live | Pauses | Wired | live > paused | creators (email); brand not told | resume later |
| Campaign live | Cancels | Wired | live > cancelled | creators (email); brand only if request pending | closed |
| Campaign live | Drops a creator | Wired | decision > rejected, slot freed | creator (email) | slot can be re-cast |

Note: No dispute path and no creator-initiated cancellation exist.

#### AF4. Roles and permissions

![AF4](img/AF4.png)

| From | To | Arrow | Status change | Who is told | What unlocks |
|---|---|---|---|---|---|
| Owner or team | Founder, HR and finance, executor | Missing | - | - | role set differs from your decision |
| Founder, HR and finance, executor | Executor sees own work only | Missing | - | - | any team member sees every campaign today |

Note: Finding WR-02. Decision D2.

## One campaign, enquiry to closure

Who acts at every step and every hand-off. Read left to right across four parts. The number in each box is the step. The letter in each circle on an arrow is W (Wired), P (Partial), N (Not wired) or M (Missing).

![campaign part 1](img/X1.png)

![campaign part 2](img/X2.png)

![campaign part 3](img/X3.png)

![campaign part 4](img/X4.png)

| Step | Who | What | Hand-off to next | Note |
|---|---|---|---|---|
| 1 | Public | Brand sends an enquiry | Wired | lead saved, owners emailed |
| 2 | Admin | Lead in To-do, BCN contacts brand | Wired | status only |
| 3 | Admin | Creates brand account, sends link | Partial | re-typed by hand |
| 4 | Brand | Sets password, signs in | Wired | can skip (WR-21) |
| 5 | Brand | Requests campaign and brief | Wired | request + Slack |
| 6 | Admin | Accepts, sends back or declines | Wired | brand emailed |
| 7 | Admin | Casts: add creators, or open to apply | Wired | slots |
| 8 | Brand | Approves creator profiles (optional) | Partial | offers manual |
| 9 | Admin | Sends offers (48 h) | Wired | creator emailed |
| 10 | Creator | Accepts, counters or declines | Partial | expiry silent |
| 11 | Admin | Sends agreement; creator signs; BCN accepts | Wired | script shared |
| 12 | Admin | Ships product, marks delivered | Partial | no order checks |
| 13 | Creator | Submits video link | Partial | link, not file |
| 14 | Brand | Sees video, comments | Wired | Slack to BCN |
| 15 | Admin | Approves or asks changes | Not wired | brand not told |
| 16 | Creator | Sends invoice when unlocked | Wired | Slack |
| 17 | Admin | Checks, records payment (UTR) | Wired | creator emailed |
| 18 | Admin | Completes campaign | Partial | brand not told |
| 19 | System | Campaign closed, briefs closed | Wired | - |

### Not in the lifecycle at all

- Usage rights (period, exclusivity, paid ads) between steps 9 and 11
- Revision limit between steps 13 and 15
- Creator-initiated cancellation after accepting
- Dispute path (late, wrong or unpaid)
- Brand told: video approved, campaign paused or closed
- Offer expiry notice to creator and BCN
- TDS on invoice and payment

## In the prototypes but not in the app

| Item | Where it appears | In the app |
|---|---|---|
| Invoice number series suggestion (MA-014 then MA-015) | admin prototype Q11 | Missing |
| TDS line on invoice and payment; earnings after TDS | admin, creator prototypes | Missing (parked 30 Nov, but the agreement text promises TDS) |
| Earnings by financial year with one tax download | creator prototype | Missing (admin payments has a FY filter) |
| Usage rights per offer (where and for how long) | creator Q2 | Missing |
| Formal revision rounds and video version history | admin, creator | Partial: history table exists, no limit or round counter |
| Creator leaves a deal after accepting | creator prototype | Partial: BCN can drop, creator can only decline an offer |
| Disputes | none, in no prototype | Missing everywhere |
| 9:00 daily summary email to the team | admin Q17 | Missing (Slack chosen on 12 Nov) |
| Approve creator with 6 second Undo | admin prototype | Not verified, not found |
| Radix primitives, no icon library | admin Q16, decision 14 Nov | Missing: lucide-react in 45 files |
| Agreement plain-words summary above full text | creator 3 | Missing |
| WhatsApp reminders | creator Q5 | Missing (email reminders exist) |
| Brand: 4 email on/off switches | brand prototype | Missing |
| Brand ideas: approve from email, timeline comments, wrap-up page, colleagues | brand-ideas | Missing |
| Roster paging counted by the database | admin | Partial (done in browser) |
| Old addresses redirect (/admin/briefs, /inbox, /leads) | admin | Partial |

### In the app but different from the prototypes

- Brand approves every video (brand prototype) versus BCN approval is final and the brand only comments (decided 16 Nov, built).
- No Add a brief for brands (brand prototype) versus brands can request a brief and BCN accepts first (built).
- 5-step creator application with Instagram (creator prototype) versus the form kept as it was (your instruction 14 Nov).
- Four admin roles (your brief) versus Owner and Team (prototype and code).

Already built and matching the prototypes: the brief journey (slots, open to apply, drop with settlement, one optional budget), Owner and Team table, offers with 48 hour expiry and final offers, platform-made invoices, check-and-pay with the changed-bank warning, CSV and reports, pause and cancel.

## Open questions and gaps

Answer by number. The full list across database, security and lifecycle is in docs/audit/OPEN-QUESTIONS.md.

D1. **Brand self-signup.** Remove /brand/signup and the login link (recommended), or keep it as admin-approved invite only.
D2. **Admin roles.** Build the four roles with executors scoped to their own work (recommended), or keep owner and team.
D3. **Video storage.** Links for drafts plus Cloudflare Stream for approved finals (recommended), Supabase Storage, or links only and drop Stream from the stack.
D4. **Usage rights.** Add duration, exclusivity, paid-ads and territory fields on the brief, shown in the offer and agreement (recommended), or keep them offline.
D5. **Creator closes account.** Block while work is live and tell BCN (recommended), or allow always.
D6. **Brand notifications.** Email on key events: video approved, campaign paused, completed or cancelled, creator dropped (recommended), none, or everything.
D7. **Lead to brand.** One-click create brand from a lead (recommended), or stay manual.
D12. **Legacy screens.** Delete old brief lists, finance and action-required redirects, and merge the two creator campaign pages after one real journey test (recommended).
D13. **Offer expiry notice.** Email the creator and add a To do for BCN (recommended), or stay silent.
D16. **After a brand approves a creator.** Send the offer automatically (recommended) or keep it manual.
D17. **Brand settings.** Add company details and email switches (as in your prototype) or keep password only.
D18. **To do list.** Keep derived (nothing stored) or add stored tasks with owner and done-by.
Q-TDS. **TDS and GST on invoices.** Needs your CA. Add TDS fields before launch, or after.
Q-DISPUTE. **Disputes and creator cancellation.** No prototype or code covers them. Define the path in Phase 4.

Gaps that are not yet decisions: usage rights, revision limits, disputes and creator-initiated cancellation exist in no prototype and no code. They are defined as proposals in docs/flows/campaign-lifecycle.md.
