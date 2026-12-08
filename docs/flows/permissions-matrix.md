# Permissions matrix

Who may do what. Companion to [campaign-lifecycle.md](./campaign-lifecycle.md).

Two things are shown for every action:

- **Today** is what the code enforces (checked in app/actions and lib/admin/guard.ts). Admin has only two roles, `owner` and `team` (lib/admin/roles.ts:8).
- **Proposed** uses the four roles you decided: platform owner (PO), business founder (BF), HR with finance (HR), executor (EX). EX is limited to briefs and campaigns where they are the owner (`owner_email`), so an executor sees and edits only their own work. This is a proposal until you answer D2 in OPEN-QUESTIONS.md.

Symbols: Y = allowed, N = not allowed, own = only for their own records or work, - = not applicable. A rule that exists only in the screen and not in the server action is not a rule; Phase 6 puts every row below in the server action and in the database.

## 1. Who is who

| Role | How they sign in | Data they reach in code |
|---|---|---|
| Public | Nothing | Landing, brands page, privacy, terms, apply form, brand enquiry form, login pages |
| Creator, not yet approved | Supabase Auth, email and password | Only the waiting and agreement screens (`creators.status` applied or in_review). The middleware and `requireCreator` hold them back |
| Creator, approved | Supabase Auth | Their own profile, offers, deals, agreements, deliverables, invoices, earnings. Open campaigns on Find work |
| Brand | Supabase Auth, account made by admin | Their own briefs, campaigns, approvals, videos, messages. Never commercials (your rule) |
| Admin owner / team | Custom signed 12 hour cookie, password, emailed 6 digit code | Everything through the service role; roles gate by app code only (finding H7) |

## 2. Public

| Action | Public | Note |
|---|---|---|
| View landing, brands, privacy, terms | Y | |
| Apply as a creator | Y | Rate limited; creates `applied` creator |
| Send a brand enquiry | Y | Rate limited; creates a lead; no CAPTCHA (S3) |
| Brand self sign-up | Y today, proposed N | /brand/signup is live (WR-01); you decided brands come only from admin |
| Anything else | N | Middleware redirects to login |

## 3. Creator and brand actions

| Action | Creator approved | Creator not approved | Brand | Today (verified) |
|---|---|---|---|---|
| Edit own profile, social links, samples | Y | Application only | - | creator.ts; DB allow-list trigger on `creators` (0052) |
| Edit own bank and PAN details | Y | N | - | payout.ts:38-39. Does not stamp `bank_changed_at` (H4) |
| See and answer own offers (accept, counter, decline) | Y | N | - | offer.ts:46,78,100 |
| Apply from Find work | Y | N | - | opportunity.ts:24 |
| Sign and upload own agreement | Y | N | - | creator-journey.ts:39,88 |
| Submit own videos and statics | Y | N | - | deliverable.ts:36 |
| Send own invoice | Y | N | - | offer.ts:164 |
| Close own account | Y today, proposed only without live work | N/A | - | creator-settings.ts:63, no guard (WR-03) |
| See other creators or other creators' deals | N | N | N | Row filters and RLS. Tested locally: no cross-creator reads |
| Create a brief or campaign request | - | - | Y | brand-portal.ts:120 |
| Edit own draft brief | - | - | Y (draft only) | DB guards after review (0043, 0049) |
| Chat on own brief | - | - | Y | brand-portal.ts:290 |
| Approve or decline a creator profile BCN shows them | - | - | Y | respondToApproval |
| Comment on a video | - | - | Y | video-comments.ts:31 |
| Approve or reject a video | - | - | N | Never set by code (`pending_brand`) |
| See creator fees, deal prices, bank details, invoices | - | - | N | **Partial. The brand brief page still receives `estimated_pay`, `max_budget` and `owner_email` in the browser payload (H2, lib/data/brief.ts:646-653)** |
| See other brands | - | - | N | Tested locally: no cross-brand reads |
| Set own password, edit own settings | - | - | Y | brand-auth.ts:125 and brand-settings.ts:20 (two actions, H6) |
| Create or deactivate a brand account | - | - | N | Admin only; you decided brands cannot deactivate |

## 4. Admin actions: today and proposed

Every row: today column is `owner` and `team`; proposed uses PO, BF, HR, EX. "own" for EX means the brief or campaign has them as owner.

| Action | Today owner | Today team | PO | BF | HR | EX | Source today |
|---|---|---|---|---|---|---|---|
| See leads and brand enquiries | Y | Y | Y | Y | N | own | leads.ts |
| See lead budgets | Y | Y | Y | Y | N | N | S5: code and comments disagree |
| Create a brand, edit, switch active | Y | Y | Y | Y | N | Y | brand.ts:35,117 |
| Review creators: approve, reject, in review | Y | Y | Y | Y | N | Y | review.ts:55. No transition guard |
| Edit creator profile | Y | Y | Y | Y | N | Y | creator edit |
| See creator PAN and bank details | Y | N | Y | N | Y | N | UI gate only: roles.ts, creators/[id]/page.tsx:29 |
| Accept, return or decline a brief request | Y | Y | Y | Y | N | own | brief.ts:181,223,271 |
| Create or edit a campaign | Y | Y | Y | Y | N | own | campaign.ts:108 |
| Make a campaign live, pause, resume, complete, reopen | Y | Y | Y | Y | N | own | campaign.ts:161,196,233,250,273 |
| Cancel a campaign | Y | Y | Y | Y | N | own | campaign.ts:290 |
| Send offers, answer counters, withdraw | Y | Y | Y | Y | N | own | campaign.ts:334,638 |
| Accept or decline applicants | Y | Y | Y | Y | N | own | campaign.ts:803,518 |
| Ask the brand to approve a profile | Y | Y | Y | Y | N | own | campaign.ts:546 |
| Send agreement, accept signed copy, mark signed | Y | Y | Y | Y | N | own | journey.ts |
| Shipping status, script, due dates | Y | Y | Y | Y | N | own | journey.ts, brief.ts |
| Review videos: approve or ask for changes | Y | Y | Y | Y | N | own | brief.ts:470 |
| Mark a creator complete | Y | Y | Y | Y | N | own | journey.ts:308 |
| Drop a creator | Y | N | Y | Y | N | N | campaign.ts:846 (`getOwnerSession`) |
| Record a dropped creator's settlement payment | Y | Y | Y | Y | Y | N | campaign.ts:875 uses `getAdminSession`: any admin today, same gap as payments (WR-02) |
| Return an invoice | Y | Y | Y | Y | Y | N | campaign.ts:905. Any admin today (WR-02) |
| Record a payment | Y | Y | Y | Y | Y | N | campaign.ts:931. Any admin today (WR-02) |
| See payments and earnings pages | Y | partly | Y | Y | Y | N | `owner` flag on payments/page.tsx:47 |
| Edit lists used in forms | Y | Y | Y | Y | N | N | settings/lists |
| Add admins, change roles | Y | N | Y | N | N | N | staff.ts, getOwnerSession |
| System health, send test updates | Y | N | Y | N | N | N | health.ts, getOwnerSession |
| Delete or erase a creator's data | N | N | Proposed Y | N | N | N | Does not exist (DU-12, B12) |

Today `team` has no way to be restricted to "my own work"; that is the gap you described (WR-02).

## 5. Rules that every row relies on

1. The server action checks the role. A hidden button is not a permission.
2. Where a rule protects money or status, the database refuses the illegal change too (campaign and deal state triggers already do this, 0060, 0062).
3. Admin actions run with the service role, so the app code is the only boundary for admin data (H7). Phase 6 adds one `withRole` wrapper and a test per role for every row above.
4. Brands see no commercials: every brand query selects an explicit column list, and the browser payload contains none of the fee, budget or owner fields (fixes H2).
5. An executor's own-work filter is enforced in the query, not only on the screen.

## 6. Open points that change this table

- D2: build the four roles (recommended) or keep owner and team.
- B1: how staff exist in the database (needed to store who did what as a real reference and to scope executors).
- S5: who sees lead budgets.
- B3: whether a brand may ever see "agreed on" or "paid on" dates.
- Whether HR with finance may see creator contact details or only money (not asked yet; recommended money and identity only).
