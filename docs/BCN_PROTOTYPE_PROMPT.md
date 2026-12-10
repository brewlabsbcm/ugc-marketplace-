# BCN: new flows and three prototypes

## Your task
Build three clickable prototypes for Blackcoffee Creator Network: **Admin**, **Creator** and **Brand**. Use the prototype skill. If more than one installed skill fits, ask me which one before starting.

Prototypes only. Do not change app code, the database or environment variables. Save them in `docs/prototypes/`.

## Rules
1. **This file is the source of truth.** Where the current app, `docs/audit/`, older flow documents or CLAUDE.md say something different about flow, roles or screens, this file wins. List each conflict you find.
2. Do not copy the current screen layouts. Do not read `docs/_legacy/`.
3. About 90% of the features already exist. Keep them. If a current feature is not mentioned here, place it where it fits and list it. Never drop one silently.
4. If something is unclear or missing, ask. Do not decide it yourself.

## Design
- Clean and simple. A new person should know what to do without training.
- One job lives in one place. No two screens that do the same thing.
- Every list row shows: current step, who it is waiting on, due date, one main button.
- A locked step says why it is locked, in plain words.
- Plain words, no internal terms. No filler stat cards or decoration.
- Admin and Brand: desktop first. Creator: mobile first. All three work on both.
- No emojis, no em dashes, no dashed borders. Languages in native script with Noto Sans. All design tokens in one CSS file.

## Accounts
- **Brands cannot register.** The landing page contact form emails BCN and appears in admin as an enquiry. Only admin creates a brand account.
- **Creators** apply on the public form and verify their email with a code before the account is created. BCN approves or rejects.
- **Staff** join by invite link. All passwords are stored hashed in the database, none in environment variables. Sign-in uses password plus an email code.
- Forgot password works for creators, brands and staff.

## Roles (three)
| Can they... | Super Admin | Finance + HR | Executor |
|---|---|---|---|
| See campaigns | All | All, view only | Own only |
| Create brands and campaigns | Yes | No | Yes |
| Run campaigns, set creator fees and maximum, negotiate | Yes | No | Yes, own |
| Drop a creator, cancel a campaign | Yes | No | Yes, own |
| Approve creator applications | Yes | No | Yes |
| See bank and PAN, record or return payments | Yes | Yes | No |
| Platform and API health | Yes | No | No |
| Add staff, change roles | Yes | No | No |

Super Admins are Dhruv, Nupur, Sid and Kirtan. Executors can see whether a creator is paid, never bank details.

## Campaign ownership
- The person who creates a campaign owns it automatically. There is no owner dropdown, so nobody can create a campaign for someone else.
- Ownership can be transferred. One person sends the request and the other must accept. Until then nothing changes.
- Pending transfers appear in both people's to-do lists.

## Structure
Brand > Campaign > Brief(s) > Creator slots.
A brief is one kind of work, for example "5 unboxing reels". When a campaign has only one brief, do not make the user feel an extra level.

There is **no brand price, margin or brand billing** anywhere in the platform.

## Money
Three lines, no others:
1. **Content fee**, per video.
2. **Ad rights**, for a period of 1, 3, 6 or 12 months.
3. **Posting** on the creator's own page.

- The brief ticks which lines the job needs and sets each amount.
- The creator sees the breakdown and one total.
- The brief also holds **maximum we can pay** per creator. Creators and brands never see it.
- Open brief: the creator applies at the shown total, or asks for a different total once, with a reason. BCN accepts, makes a final offer, or passes. A request above the maximum is flagged.
- Invited creators get private amounts.
- Accepted amounts flow into the agreement and the invoice. Nothing is retyped.
- Ad rights show an expiry date. An extension is a new small agreement and payment.
- Brands never see any amount.

## Flow
1. **Create campaign and brief.** Brand, name, what is needed, number of videos, product or not, money lines, maximum, final delivery date, and the two approval switches.
2. **Fill slots.** Some by direct invite, the rest open to apply, in the same screen.
3. **Shortlist.** Applicants side by side with work, followers and asked total. BCN picks.
4. **Brand approval of creators** (if the switch is on). Brand gets one sheet with invited and shortlisted creators, no amounts, and approves or rejects with a reason. Offers are confirmed after this.
5. **Offer.** 48 hours to answer.
6. **Agreement.** Sent, signed, checked by BCN.
7. **Product** (skipped if none) and **script**, in parallel. Each creator has their own script, started from the brief's notes, edited in one place only. If the script approval switch is on, the creator sees it only after the brand approves.
8. **Video.** Unlocks when the script is ready and the product is delivered. BCN approves or asks for changes, at most 2 rounds.
9. **Brand sees videos and comments.** The brand never approves a video. Comments go to BCN, who decides what reaches the creator.
10. **Invoice and payment.** Invoice unlocks after all that creator's videos are approved and bank details exist.
11. **Close.** The brand sees "Delivered" once all videos are approved. BCN closes the campaign only when every creator is paid or dropped and no offer is open.

Nothing unlocks early. Each step has its own due date worked back from the final delivery date.

## When things go wrong
The platform flags it and a person at BCN decides. Nothing cancels or penalises anyone automatically, except an unanswered offer expiring.

| Case | What happens |
|---|---|
| Offer unanswered for 48 hours | Expires, both sides told, slot reopens |
| Creator backs out before signing | Slot reopens |
| Creator backs out after signing | BCN drops them, records product to return, no payment, slot reopens |
| Product late, lost or damaged | BCN marks it and reships, due dates move |
| Creator late | Reminder a day before, red on the due date, BCN extends or drops |
| Video not right after 2 rounds | BCN allows one more, or drops with part payment |
| Brand rejects the shortlist | Brand gives a reason, BCN sends a new one |
| Brand comments after approval | BCN ignores it or opens a paid revision |
| Brand pauses | Everyone told, due dates freeze |
| Brand cancels midway | BCN settles each creator: not signed, nothing. Signed with no video, nothing or a small fee. Video sent, full content fee. Ad rights and posting only if used |

## What each panel holds
**Admin**
- To-do: only what needs this person.
- Campaigns: one page per campaign with brief tabs and one row per creator. Details open in a side panel. This is the only place a creator's work is managed.
- Creators, Brands (with enquiries), Payments, Settings, each shown only to roles allowed.

**Creator**
- Offers, Find work, My work (one clear next step per job), Earnings and invoices, Profile.

**Brand**
- Campaigns with progress, Approvals (creators and scripts when switched on), Videos with comments.
- A "Request a campaign" button with one text box. It reaches admin as an enquiry. Brands do not write briefs.

## Proposed, not yet confirmed
Show these in the prototypes and mark them "to confirm":
1. A Super Admin can reassign a campaign without acceptance if its owner is away or has left.
2. "Create brand" from an enquiry fills the form from the enquiry.
3. Creators get an email when their application is approved or rejected.
4. Brands get an email when an approval is waiting and when new videos are ready.
5. The old campaign budget field is removed.

## Out of scope for now
TDS and GST, dispute handling, exclusivity and raw footage fees, video file hosting (keep pasted links).

## Deliver
1. Three prototypes, each clickable through the whole flow, including the locked, late and empty states.
2. A coverage list: every current feature and where it now lives.
3. A list of conflicts with the current app and docs, and any questions.

Then stop. Do not start building until I approve the prototypes.
