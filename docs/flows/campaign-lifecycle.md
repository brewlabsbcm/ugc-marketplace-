# Campaign lifecycle

From a brand enquiry to a closed campaign: every state, who moves it, what has to be true first, what happens automatically, and what happens when it goes wrong.

How to read this document:

- **Today** is what the code and migrations do, verified from the repository. Each row names the file. The live database was not read, so database rules are "from the migrations" and are Not verified against production.
- **Proposal** is something that does not exist today. It is written so you can accept, change or reject it. It is never built until you decide. Every proposal points at a question in [OPEN-QUESTIONS.md](../audit/OPEN-QUESTIONS.md).
- Labels: Working end to end, Partial, UI only (not wired), Broken, Missing.
- Roles are named as you decided them: platform owner, business founder, HR with finance, executor. Today the code only has `owner` and `team` (lib/admin/roles.ts:8). Where a rule says "owner" it is what the code checks today; where it says "proposed" it uses the four roles. The full role by action table is in [permissions-matrix.md](./permissions-matrix.md).

## 0. The shape of the data

Brand has campaigns. A campaign has one or more briefs. Each creator on a brief has one deal (`brief_creator_tracking`, with its offer history in `deal_offers`). A deal that is agreed leads to an agreement (MOU) row in `campaign_creators`, then shipping, script, deliverables (videos and statics), an invoice and a payment. Sources: supabase/migrations 0057, 0060, 0062, 0063; docs/audit/04-database.md.

## 1. Brand enquiry to brand account

| Step | State | Who moves it | Precondition | Automatic follow-up | Failure path | Label |
|---|---|---|---|---|---|---|
| Enquiry sent from the landing page | `leads.status = new` | Public visitor (app/actions/brand-inquiry.ts:29) | Form valid, rate limit not hit | Owners emailed, brand gets a confirmation, item appears in the admin To do (lib/inbox.ts:12) | Rate limit or invalid input: error on the form. Email failure is only logged | Working end to end |
| Follow up | `contacted`, `closed` | Admin (app/actions/leads.ts:16) | Signed in as admin | None | None | Working end to end |
| Make the brand account | `brands.status = active` | Admin creates the brand (app/actions/brand.ts:35) | Staff retypes name, email and phone from the lead | Setup link emailed to the brand (brandWelcome) | Email in use as creator or other brand: refused (lib/emailUse.ts) | Partial: the lead is not linked to the brand (WR-06) |
| Brand sets a password | `password_set_at` stamped | Brand (brand-auth.ts:125) | Valid setup link | Lands in the portal | The stamp can fail silently (finding H6, 02-security.md); the portal does not require a set password (WR-21) | Partial |

Outside your decision: brands can also sign up themselves at /brand/signup (brand-auth.ts:45), created `inactive` until admin switches them on. You decided brand accounts come only from admin (D1).

**Proposal P1 (D7):** a "Create brand from this lead" button that prefills the form, links `leads.converted_brand_id` and marks the lead contacted.

## 2. Brief and campaign request

A brand's request creates a brief and, through a database trigger, a campaign in `requested` (migration 0057:271).

| Step | State | Who moves it | Precondition | Automatic follow-up | Failure path | Label |
|---|---|---|---|---|---|---|
| Brand saves a draft | `briefs.review_status = draft` | Brand (brand-portal.ts) | Brand active | Invisible to BCN | None | Working end to end |
| Brand sends the request | `pending`, campaign `requested` | Brand (brand-portal.ts:120) | Brief valid (Zod) | Brand emailed "received", Slack to team, admin To do `request` | Invalid input: error | Working end to end |
| BCN accepts | `approved`, campaign `live` | Admin (brief.ts:271) | A pending brief | Trigger `briefs_follow_review` (0057:432) makes the campaign live; brand emailed | Pre-conditions held by trigger 0043 | Working end to end |
| BCN sends it back | back to `draft` with a note | Admin (brief.ts:181) | Pending brief | Brand emailed, sees the note; resending returns it to the requests list | None | Working end to end |
| BCN declines | `declined` | Admin (brief.ts:223) | Pending brief | Campaign cancelled if it has nothing in it; brand emailed with the reason | None | Working end to end |
| BCN creates a campaign directly | `live` | Admin (campaign.ts:108) | Brand exists | None to the brand | None | Working end to end |
| "Make live" on a requested campaign | `live` | Admin (campaign.ts:161) | Campaign is `requested` | None | Brand is not told when this path is used | Partial |

Brief fields that a brand may not set after BCN accepts are guarded in the database (0049, 0062). Statics are a second kind of deliverable (0062). Dates: a brief cannot be due after its campaign (0062).

## 3. Campaign states

Enforced in the database by `guard_campaign_completion` (migration 0060). Any screen or action that breaks these gets an error.

| From | To | Who moves it today | Condition in the database | Automatic follow-up |
|---|---|---|---|---|
| draft | requested, live, cancelled | Not used. App code never sets `draft` (CQ-04) | - | - |
| requested | live | Admin | - | - |
| requested | cancelled | Admin | No agreed creator, nothing invoiced | Offers withdrawn, creators emailed (campaign.ts:290) |
| live | paused | Admin (campaign.ts:233) | - | Open offers get the paused time back (campaign.ts:260), creators emailed. Brand is not told |
| paused | live | Admin (campaign.ts:250) | - | Creators emailed |
| live or paused | cancelled | Admin (campaign.ts:290) | No creator has agreed to work, and no invoice that is not void | Offers withdrawn, creators emailed; brand emailed only for a pending request |
| live | completed | Admin (campaign.ts:196) | At least one agreed creator; no open offers; no creator left unpaid; no unapproved videos (`campaign_blockers`) | Briefs closed, applicants waiting are declined and emailed. Brand and creators are not emailed |
| completed | live | Admin, "Reopen" (campaign.ts:273) | None beyond the state table | Nobody is told. Whether payment records stay consistent is Not verified |
| cancelled | anything | Not allowed | - | - |

What a paused campaign does: creators cannot accept an offer ("This campaign is on hold", accept_deal in 0060), expiry clocks stop, the daily reminders only run for live campaigns (lib/data/reminders.ts).

**Proposal P2 (D6):** email the brand when its campaign is paused, resumed, completed, cancelled or reopened, and when a creator is dropped. Today none of these reach the brand (WR-07).

## 4. Casting: approvals, slots, offers, applications

There are two ways a creator gets onto a brief: BCN invites them (offer), or they apply from Find work.

### 4.1 Slots

A brief that asks for N creators has N slots (0063). An open offer, an agreed creator, or a profile waiting with the brand holds one. An offer past its deadline holds none, unless the campaign is paused. Any number of creators may apply; an offer needs a free slot. When the last slot is agreed the brief closes to applications by itself. A brief with no creator count has no limit.

### 4.2 Brand approval of creator profiles (optional per brief)

| Step | State | Who | Precondition | Follow-up | Failure path | Label |
|---|---|---|---|---|---|---|
| BCN asks the brand to approve a profile | `brief_approvals.status = pending` | Admin (campaign.ts:546) | Creator approved by BCN | Brand emailed, shows in Approvals; offers held until yes | Brand says "changes requested": the creator is held and listed as "the brand declined" (campaign.ts:396-399) | Working end to end |
| Brand answers | `approved` or `changes_requested` | Brand (respondToApproval) | Pending request | Slack to team, To do `send_offer` on yes | None | Working end to end |
| After yes | The offer must be sent by hand | Admin | - | None. Not automatic | A yes can sit unnoticed apart from the To do | Partial |

Brands choose creators for BCN's roster only through this approval. BCN decides whether a creator is approved at all (reviewCreator, review.ts:55).

**Proposal P3 (D16):** after a brand approves a profile, send the offer automatically with the fee BCN already set, or keep it manual. Recommended: automatic, with a To do shown if it fails.

### 4.3 Offer state machine (`brief_creator_tracking.offer_state`)

Enforced by a trigger (0062:301-311). An accepted deal cannot change state at all; it can only be dropped (section 8).

| From | To | Who | What it does | Follow-up | Label |
|---|---|---|---|---|---|
| none | offered | Admin, "Add creators" (sendOffers, campaign.ts:334) | Writes deal, offer row, expiry time (set at send, 48 hours in the screens; the default is Not verified), holds a slot | Creator emailed, badge in the creator nav | Working end to end |
| offered | accepted | Creator (offer.ts:46) via `accept_deal` | One transaction: offer outcome, deal, creator on the brief, agreement row (0060) | BCN Slack, creator told agreement is next | Partial: BCN is not emailed, only Slack and the To do `send_agreement` |
| offered | countered | Creator "Suggest a fee" (offer.ts:100) | Counter stored | Slack, To do `counter_offer` | Working. Blocked on final or fixed-fee offers |
| countered | offered, accepted, declined | Admin, "Answer counter" (campaign.ts:638) | - | Creator emailed | Working end to end |
| offered or countered | declined | Creator (offer.ts:78) | Slot freed | Slack | Working end to end |
| offered or countered | withdrawn | Admin | Slot freed | Creator emailed | Working end to end |
| offered or countered | expired | Daily cron (`expireStaleOffers`, lib/data/campaigns.ts:491) | Slot freed | None | Not wired: no email, no To do, and a countered offer expires if BCN is slow (WR-08) |
| declined, withdrawn, expired | offered | Admin sends again | New offer | As above | Working end to end |

Guards in code: no offer to a creator with no login, with a live invoice on the campaign, or waiting on the brand (campaign.ts:383-399; `has_live_invoice` in 0062).

**Proposal P4 (D13):** when an offer expires, email the creator and add a To do for BCN. Recommended.

### 4.4 Applications from Find work

| Step | State | Who | Follow-up | Label |
|---|---|---|---|---|
| Creator applies | `brief_applications.status = pending` | Creator (opportunity.ts:24) | Slack, To do `applicants` | Working end to end |
| BCN accepts at the applicant's price | agreed through RPC | Admin (campaign.ts:803) | Creator emailed | Working end to end |
| BCN sends an offer instead | `shortlisted` | Admin | As offers | Working end to end |
| BCN declines | `declined` | Admin (campaign.ts:518) | Creator emailed | Working end to end |
| Brief closes or campaign completes | waiting applicants declined | System (campaign.ts:196, 0062) | Emailed | Working end to end |

Find work only takes applications for work that can still happen (0062 section 7).

## 5. Agreement (MOU), shipping, script

| Step | State | Who | Precondition | Follow-up | Failure path | Label |
|---|---|---|---|---|---|---|
| BCN sends the agreement (link or uploaded file) | `mou_sent_at` | Admin (journey.ts:75, 132) | Should be: deal accepted. Code checks only brief and creator, not the deal (WR-10) | Creator emailed "agreement ready" | Can be sent to a creator who never agreed | Partial |
| Creator signs and uploads, or links, the signed copy | `signed_mou_path` | Creator (creator-journey.ts:39, 88) | Agreement sent | Slack, To do `check_signed` | File stored before the row is written: a failure leaves an orphan file (CQ-10) | Working end to end |
| BCN accepts the signed copy | `mou_received_at`, `finalized_at` | Admin (journey.ts:181) | Signed copy exists | Script shared with the creator; script email | None | Working end to end |
| BCN asks again | feedback text | Admin (journey.ts:209) | - | Shown on the creator's dashboard, no email (decision recorded in code) | Creator may not look | Working end to end |
| BCN marks signed offline | `mou_received_at` | Admin (journey.ts:237) | Deal accepted (this one checks) | Script shared | None | Working end to end |
| Reminders | - | Daily cron | Agreement sent 3 days ago, unsigned | Emailed every 3 days, 3 times at most (lib/data/reminders.ts) | After three, silence | Working end to end |
| Shipping: shipped, delivered | `shipping_status` | Admin (journey.ts:260) | Should be: agreement signed. No order check; a "no row matched" still says "Shipping updated." | Shipped email; delivered sets the video due date. Delivered sends no email | Status can go backwards, or be set before the creator has signed | Partial |
| Product returned | `product_returned_at` | Admin (tracker.ts:111) | - | None | Flag only | Partial (WR-24) |
| Script | deliverable type `script` | Admin (brief.ts:572); brief-wide link (0063) shared once the creator signs | - | Creator emailed on first share | None | Working end to end |

**Proposal P5:** agreement cannot be sent unless the deal is accepted; shipping cannot be set shipped or delivered before the agreement is signed (or the brief ships nothing); a no-match update returns an error. These are rules to enforce in code and in the database (Phase 6). Recommended: yes, since both are wrong-order bugs today.

## 6. Video, revisions and approval

| Step | State | Who | Precondition | Follow-up | Failure path | Label |
|---|---|---|---|---|---|---|
| Creator submits a video or static | `deliverables.status = pending_admin`, revision row written (0043) | Creator (deliverable.ts:36) | Agreement signed. What the creator owes is their deal, not the brief (0062) | Slack; brand emailed (deliverable.ts:114-121); timeline | It is a pasted link, not an uploaded file (WR-04, D3). A link can die or change after approval | Working end to end for links; file upload is Missing |
| BCN asks for changes | `rejected` with feedback | Admin (brief.ts:470) | Pending video | Creator emailed (revisionRequestedEmail) | Brand is not told that BCN passed on a comment | Working end to end |
| Creator resubmits | new revision, back to `pending_admin` | Creator | Only a rejected video may be resubmitted (DB, 0050:61) | As first submission | **No limit on revisions** | Working end to end |
| BCN approves | `approved` | Admin (brief.ts:470) | Pending video | Creator emailed; when the last piece is approved the creator is told they can invoice (creatorMoney.ts:246) | **Brand is not told the video was approved** (WR-07) | Working end to end |
| Brand comments on a video | `video_comments` | Brand (video-comments.ts:31) | - | Slack, timeline, To do `brand_comment` | - | Working end to end |
| BCN replies to a brand comment | `video_comments` | Admin (video-comments.ts:62) | - | None to the brand | Brand sees it only on its next visit | Partial |
| Mark creator complete | `completed_at` | Admin (journey.ts:308) | All pieces approved | Creator emailed | None | Working end to end |

Brands never approve or reject a video in the code: `pending_brand` and `rejected_by = 'brand'` are read in about 12 places but never set (CQ-04, wiring-audit section 5). BCN is the reviewer and the brand comments.

**Proposal P6 (L1, L8):** decide whether the brand has any approval power over a video. Recommended: no; BCN approves, the brand comments, and BCN decides what to pass on. Then delete the dead `pending_brand` values.

**Proposal P7 (L1):** a revision limit per deal (for example two rounds included, more on BCN's say), shown to the creator on the offer, with a visible "revision 2 of 2" counter and a To do for BCN when the limit is hit. Recommended: two rounds included; BCN can grant more.

## 7. Usage rights, deadlines, invoices and payouts

### 7.1 Usage rights

Missing (WR-05). There is no field for duration, exclusivity, paid ads or territory anywhere in the brief, offer, deal or agreement. lib/agreement.ts:164-183 refers to "unless the Brief states otherwise" and the terms page (app/terms/page.tsx:150-212) depends on a "Mandate", but the brief has no such field. The landing page promises "usage rights agreed" (WR-05).

**Proposal P8 (D4):** per brief, then copied onto each deal when the offer is sent: usage duration in months, paid ads allowed (yes or no), exclusivity (none, category, months), territory, and whether the brand may whitelist the creator's handle. Shown on the offer, in the agreement and on the brand's view of the brief. A change after the offer is sent creates a new offer. Recommended.

### 7.2 Deadlines

| Deadline | Today | Label |
|---|---|---|
| Offer closes | Set when the offer is sent; paused while the campaign is paused (campaign.ts:260) | Working end to end |
| Offer closing within 24 hours | Reminder email, once per offer (lib/data/reminders.ts) | Working end to end |
| Agreement unsigned | Reminder at 3 days, then every 3 days, at most 3 (lib/data/reminders.ts) | Working end to end |
| Video due date | Set to a date when the product is marked delivered, or by admin (journey.ts:368). Reminder the day before, then every 3 days after the date, at most 3 | Working end to end |
| What happens when work is late | Nothing besides the reminders. No flag for BCN, no consequence | Missing |
| Campaign and brief dates | A brief cannot be due after its campaign (0062) | Working end to end |
| Pay within 15 days | Promised in copy (lib/nextStep.ts, offer.ts:224, landing). Not computed or enforced anywhere | Missing |

**Proposal P9 (L2):** a late-work To do for BCN at 3 days overdue, and the same for any invoice that has been "sent" for more than 15 days without a payment. These are alerts only; no automatic penalties.

### 7.3 Invoice and payment (`invoices`, `payments`)

| Step | State | Who | Precondition | Follow-up | Failure path | Label |
|---|---|---|---|---|---|---|
| Creator sends the invoice | `sent` | Creator (offer.ts:164) | All pieces they agreed to are approved. The database refuses changes to agreed work once invoiced (0062) | Slack, To do `invoice` | A creator can invoice only what was agreed. No TDS or currency fields (Q-TDS) | Working end to end |
| BCN returns it | `returned` with reason | Any admin today (campaign.ts:905). WR-02: should be finance only | Invoice sent | Creator emailed; can resend | None | Working end to end |
| BCN records the payment | invoice `paid`, `payments` row | Any admin today (campaign.ts:931). Proposed: owner, founder, HR with finance | Payment amount must equal the invoice (0062) | Creator emailed with the UTR | `bank_transfer` is the only method used | Working end to end |
| Invoice statuses `approved`, `void` | Never set by app code | - | - | Read in several places (CQ-04) | Dead values | Not used |

Bank details are encrypted when `PAYOUT_ENCRYPTION_KEY` is set; if it is not, they are saved in plain text (finding H1, 02-security.md). A creator can edit bank details without the "changed" flag being set (H4). The 15-day promise, TDS and GST are the Q-TDS questions.

**Proposal P10 (B5):** while an invoice is `sent` a creator cannot change bank details; changes need a BCN confirmation first.

## 8. Dropping, pausing, cancelling, disputes, closure

### 8.1 Dropping a creator (0063)

An agreed creator who disappears blocks the campaign: the deal cannot be withdrawn and the campaign cannot be completed or cancelled. Today an owner can drop them (campaign.ts:846, owner only) and any admin can record what is owed, including zero, and mark it paid (`recordSettlement`, campaign.ts:874, not owner-gated). The campaign waits until an amount above zero is marked paid. The creator is emailed and the slot frees. Label: Working end to end. Proposed: also email the brand (P2).

### 8.2 Creator closes their own account

Not wired (WR-03). `deactivateAccount` (creator-settings.ts:63) sets the creator to `rejected` and blocks login with no check for agreed deals, open offers, unsent or unpaid invoices, and tells nobody at BCN. That also blocks the campaign from completing.

**Proposal P11 (D5):** a creator with live work cannot close their account; they are told to message BCN. Otherwise closing is allowed and BCN gets a Slack message. Recommended.

### 8.3 Creator cancels after agreeing

Missing. A creator who agrees and then cannot deliver has only one route today: BCN drops them (8.1).

**Proposal P12 (L4):** a "I can no longer do this" button on an agreed deal that tells BCN and puts a To do in front of an owner, who then drops the creator with a settlement (8.1). The creator cannot drop themselves. Recommended.

### 8.4 Brand cancels or changes after agreement

The database refuses to cancel a campaign once a creator agreed or invoiced (0060). The only exits are complete (with blockers cleared) or pause. There is no brand-initiated cancel and no rule for what the brand owes.

**Proposal P13 (L5):** a brand asks BCN in the brief thread; only BCN cancels. Define the rule for what is owed to creators who agreed (drop with settlement per creator). The business terms (cancellation fee) are a decision for BCN and its lawyer, not the code.

### 8.5 Disputes

Missing (Q-DISPUTE). No prototype and no code covers a creator who disagrees with a revision request, a brand who rejects delivered work after approval, a payment that does not arrive, or a quality complaint.

**Proposal P14 (L6):** a "Raise an issue" action on a deal for creator and brand, which creates an issue record (who, deal, text, status open or closed, resolved by, note) visible to BCN only, a Slack alert and a To do. No money moves automatically. While an issue is open the deal cannot be marked complete and the campaign cannot be completed. Recommended as a minimal path before launch.

### 8.6 Completion and closure

Completing needs the three blockers cleared (open offers, unapproved videos, unpaid creators) and at least one agreed creator (0060). Briefs close and waiting applicants are declined. Reopen is allowed and leaves no trace of why (`completed_at` is cleared).

**Proposal P15 (L7):** reopen needs a reason (stored, shown on the timeline) and notifies the brand and the creators on the campaign. Recommended.

## 9. What runs automatically

| What | When | Where | Label |
|---|---|---|---|
| Close offers past their deadline | Daily 00:30 UTC (vercel.json) | app/api/cron/offers, `expireStaleOffers` | Working. No message to anyone (WR-08) |
| Offer closing, agreement and work-due reminders | Same daily run | lib/data/reminders.ts | Working. The email log stops repeats |
| Instagram data refresh | Weekly, Monday 03:00 UTC | app/api/cron/instagram | Working code; depends on Meta approval (Not verified) |
| Campaign status checks | On every update | trigger `guard_campaign_completion` (0060) | Working |
| Deal state checks | On every update | trigger in 0062:301-316 | Working |
| Brief and campaign linking | On review | trigger `briefs_follow_review` (0057:432) | Working |
| Purging old logs | Scheduled? | `purge_old_logs` | Not verified that pg_cron is on |

## 10. Notification gaps in one table

Creators get email only. Brands get email for brief reviewed, returned, messages, creator profiles and video submitted. Admins get Slack plus a To do list derived from the data (nothing stored). Email is sent in the background with no retry (CQ-12).

| Event | Creator | Brand | BCN |
|---|---|---|---|
| Offer accepted or countered | - | - | Slack and To do only |
| Offer expired | No | - | No |
| Agreement signed | - | - | Slack and To do |
| Video approved | Yes | No | - |
| BCN comment on a video | - | No | - |
| Campaign paused, completed, reopened | Paused and resumed yes; completed no | No | - |
| Campaign cancelled | Yes | Only for a pending request | - |
| Creator dropped | Yes | No | - |
| Creator closes account | - | - | No |
| Invoice sent | - | - | Slack and To do, no email |

Source: docs/audit/work/wiring-audit.md section 4.

## 11. Failure paths that exist today, in one place

| What goes wrong | What the system does |
|---|---|
| Creator never answers an offer | Offer expires at the deadline, slot frees, nobody is told |
| Creator agrees then disappears | Owner drops them and records a settlement; the campaign waits until it is paid |
| Brand never answers a profile approval | The creator stays held; no reminder, no expiry |
| Signed agreement is wrong | BCN asks again; creator sees it on the dashboard only |
| Video not good enough | BCN rejects with feedback; unlimited rounds |
| Invoice wrong | BCN returns it with a reason; creator can resend |
| Payment recorded for the wrong amount | Refused by the database (0062) |
| Campaign needs to stop | Pause; cancel only if nobody agreed or invoiced; otherwise complete |
| Creator disputes or complains | No route (Q-DISPUTE) |
| Email fails | Logged, no retry; a missing email key makes every email a silent no-op (CQ-12) |

## 12. Not verified

- Production schema: whether migrations 0057 to 0063 are all applied, and whether any row breaks the rules above. Run the read-only checks at the end of 0062 and 0060.
- The default offer deadline (48 hours per the wiring audit; the setting is a variable in campaign.ts:375).
- Whether any process outside the app sets invoice `approved` or `void`.
- Who actually receives Slack team updates and which owners get the emails (Vercel and Slack settings are outside the repo).
