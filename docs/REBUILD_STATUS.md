# Rebuild status: campaigns, offers, invoices

The build of the two signed-off prototypes (`prototype-admin`, `prototype-creator`, 14 November 2026). Order: database, admin, creator, emails and toasts, then the brand portal. Each step keeps the live app working.

## Before anything ships (30 Nov)
- [x] `0061_pay_follows_the_deal.sql` and `0062_rules_dates_and_statics.sql` are on the live database (Dhruv, 30 Nov). Don't run 0062 again after 0063.
- [ ] Run `0063_slots_and_drops.sql`. Until it runs the app works, but slots are only held on screen, dropping a creator says it needs 0063, and a script for the whole brief can't be saved.
- [ ] Run the read-only checks at the end of 0062 and fix any rows they return.
- [ ] Click through offer, accept, submit, approve, invoice and pay with the [TEST] accounts, once with videos only and once with statics.
- [x] Open questions in `prototype-journey` decided (30 Nov): all as recommended, and built.

## Before anything ships (16 Nov)
- [ ] Run `0061_pay_follows_the_deal.sql` (safe to run twice). Until it runs, the older brief screens and a creator's own My work card still say the pay is not set.
- [ ] Run `0059_video_comments.sql`, then `0060_campaign_control.sql`, in the Supabase SQL editor, in that order. Both are additive and safe to run twice. The app code needs them: accepting an offer uses a function from 0060, comments use the table from 0059.
- [ ] The campaign "hcbszbcj" (made as a test on live, completed with no work): reopen it, then cancel it.
- [ ] 12 agreed deals on the ARKs campaign have no fee: Campaigns, ARKs, Briefs, Set fee on each. 90 approved creators have no login: they can't be offered work until invited.

## Before anything ships
- [ ] Push the password-link fixes (approved creators can't log in until then). Waiting for Dhruv's go-ahead.
- [x] Migration 0057 is on the live database (checked 14 Nov). Don't run it again.
- [ ] Run `supabase/migrations/0058_application_fee.sql` in the Supabase SQL editor (a suggested fee and reason on applications). The app works without it: a fee typed on Find work goes into the message until it's run.

## 1. Database
- [x] Migration 0057: campaigns, campaign_finance, deal offers on `brief_creator_tracking`, `deal_offers`, `campaign_creators`, `invoices`, `payments`, invoice details on `creator_payout_details`, `campaign_stats`, and the rules (no invoice before every video is approved and details are complete; no completed campaign with open offers or unpaid creators).
- [x] Tested on PGlite against migrations 0001 to 0056 with sample data: 40 checks pass (data move, rules, row security, brand drafts, agreement sync). Safe to re-run.
- [x] Migration 0058: suggested fee on applications. Applies on PGlite after 0001 to 0057.
- [x] `lib/database.types.ts` updated by hand to match (regenerate with `npm run types:db` after 0058 is applied).

## 2. Instagram (option 1, creator connects)
- [x] Disconnect button on the creator profile (`app/actions/instagram.ts`), needed for Meta's app review.
- [x] Setup brief for Dhruv and the Claude helping him: `docs/INSTAGRAM_SETUP.md`.
- [ ] Test the connect on the live site: the redirect address is the live domain, so it can't be tested on localhost.

## 3. Admin
- [x] Data: `lib/data/campaigns.ts` (list paged by 10, campaign with briefs, deals, people, invoices, blockers; offer expiry).
- [x] Actions: `app/actions/campaign.ts` (create, edit, make live, complete; send offers, answer a counter, withdraw; send back an invoice, record a payment).
- [x] Pages: Campaigns, New and Edit campaign, Campaign (stages, completion check, briefs with deals and offer panels, creators, payments).
- [x] Payments (`/admin/payments`): this month, last month, quarter, financial year, all time or picked dates; brand and search filters; To pay, Sent back, Paid, Reports (12 months and by brand); CSV download (no PAN or bank columns).
- [x] Home: three things to start with, live campaigns, money, this week, coming in.
- [x] To do: briefs, applications, leads, brand sign-ups, counter-offers and invoices.
- [x] Creators: 10 per page with Prev/Next, filters in the address, followers slider; an applicant's page has Back to Applications and Prev/Next through the queue.
- [x] Navigation: Home, To do, Campaigns, Creators, Brands, Payments.
- [ ] Messages and activity tabs on the campaign (each brief's page still has them).
- [ ] Old addresses redirect once the new pages replace them.
- [ ] Roster paging in the database (today it pages in the browser over every row; fine at today's size).

## 4. Creator
- [x] Application form: today's form and look kept.
- [x] Get ready on Home: agreement, bank, invoice details, shipping address, Instagram.
- [x] Offers page: accept, suggest a fee with a reason, decline. Accepting puts them on the brief, so scripts and videos follow.
- [x] Find work: apply at the fee, or suggest a fee with a reason when the brief is negotiable.
- [x] Invoices page, invoice details on Profile, Payment and tax.
- [x] Campaign page per campaign (`/creator/campaigns/[id]`): stages, each brief, agreement, invoice.
- [x] Menu: My work (with Offers) and Earnings (with Invoices).
- [ ] Earnings by financial year.

## 5. Emails and toasts
- [x] One email layout (`lib/emails/layout.ts`) for every email, the no-reply line inside its footer; brand enquiry emails moved onto it.
- [x] Ready-to-invoice email when a creator's last video in a campaign is approved (or what details to add first).
- [x] Toasts on log in and log out (`lib/flash.ts`), and on every save.

## 6. Brand portal
- [x] Campaigns (`/brand/campaigns`): each campaign, its briefs, creators confirmed and videos approved. Never any fees.
- [x] Request a campaign (New brief) and Add a brief to an open campaign.
- [x] A brief's Back goes to its campaign.
- [ ] Brand sign-up form rebuilt like the creator form.

## Checks
- Typecheck clean, 169 tests, production build passes (14 Nov).
- Walked through locally as the [TEST] owner, creator and brand: every page loads with no errors; the creator accepted the ₹6,000 final offer and the campaign page, invoices and Home followed.
- Not walked through: Find work's fee suggestion and the applications Prev/Next (no open brief or applicant to try them on without showing a test brief to real creators).
- Offers nobody answers close daily (`/api/cron/offers`, needs `CRON_SECRET`) and before a campaign completes.

## Rules to keep (RULES.md)
- Pickers use `OptionTile`; no outline pill selectors; no dashed borders; tokens only.
- Icons: lucide is being removed (Dhruv, 14 Nov). Words for actions, real platform logos only. RULES.md changes when the last lucide import goes.
