# What is open

Updated 10 December 2026. Only what still needs doing or watching. Finished work and past audits were removed; the code and `BUILD_DECISIONS.md` say how things work now.

## Take this version live

The new code needs the new database. Do steps 1 to 4 in one sitting, at a quiet hour: between step 2 and the new deploy, the old site does not match the database.

1. **Vercel, Settings, Environment Variables** (Production):
   - `CRON_SECRET`: add it, any long random value. Offer expiry and reminders do not run without it.
   - `ADMIN_SESSION_SECRET`: must be 32 characters or more. Replace it if unsure.
   - `PAYOUT_ENCRYPTION_KEY`: keep the existing value. A new one makes saved bank details unreadable.
2. **Trial run.** Apply `supabase/updates/2026-12-10_go_live.sql` inside a transaction and roll it back. If it names missing earlier updates, run those files first.
3. **Copy the data** to disk (the free plan has no backups), then run the file for real. It is one transaction: if anything fails, nothing changes.
4. **Deploy** the new code (push to `main`).
5. **Staff passwords.** Dhruv and Nupur use "Forgot password" on the admin sign-in page once, then invite Sid and Kirtan from Settings, Team and roles.
6. **Check** Admin, Settings, Health: every line green.
7. Once sign-in works, remove `ADMIN_DHRUV_PASSWORD_HASH` and `ADMIN_NUPUR_PASSWORD_HASH` from Vercel.
8. If creators saved bank details before the key existed, run `scripts/encrypt-payouts.mjs` once.

Optional: `TURNSTILE_SECRET_KEY` and `NEXT_PUBLIC_TURNSTILE_SITE_KEY` add a human check to the creator application.

## Test on live

Use `[TEST]` records only: approving, offering or cancelling on a real record emails a real person.

1. Team: sign in, land on To-do. Create a brand from an enquiry, a campaign, a brief. Money and dates opens by itself.
2. Executor: sees only their own campaigns, also by address. Hand one over; the other person accepts.
3. Creator: apply, enter the email code, get approved, set a password from the email.
4. Offer: the breakdown shows content, ad rights and posting. Sign. Until BCN checks it, the video box is locked.
5. Brand: request a campaign, approve creators and a script, comment on an approved video, see "Delivered".
6. Send a video, ask for changes twice, then allow one more. Invoice: one line per money line.
7. Pause and resume (dates move). Cancel a second campaign midway and check each amount.
8. Finance + HR: To-do shows invoices, settlements and extension payments only.
9. Everyone: light and dark, and on a phone.

## Not tested yet

- Nothing has run against the real Supabase, Resend, Meta, Slack or Turnstile. It was walked through on a local stand-in.
- Not seen on screen: a product lost or damaged, giving extra days, a brand turning a creator down, a creator declining, an offer expiring after 48 hours, sending an invoice back, uploading files (links were used), message threads, bulk approval, changing or removing staff, Instagram verification.
- A rendering error (React #418) appeared now and then on a first page load. It did not recur in 48 further loads and is not tracked down.

## Partly built

- The agreed amounts show beside the agreement; the agreement file itself is still yours to write.
- Invoice, payment and close screens follow the new rules but were not redesigned to the prototype.

## Known limits

- A creator's work is managed on the brief page, not the campaign page. This was the main thing that made admin feel like two places.
- Money lines price videos, not statics. A brief with statics keeps its own budget and fees.
- The creator agreement is very long on a phone, with Agree only at the bottom.
- The offer form shows static-post boxes even on a video-only brief.
- Older screens still use hand-built controls, not shadcn.
- No reminder when ad rights are about to end.
- A dropped creator cannot be offered work again on the same campaign.
- Agreements marked signed by an upload before this update stay marked.
- No lint (the repo has no ESLint config).

## Security hardening left for later

- Sign-out is still a GET.
- The content security policy still allows inline scripts.
- No human check on the landing contact form, because the landing page does not change.
- Policy helper functions are still callable by signed-in users; closing them needs a staging project to test.

## Later

- Instagram verification: `INSTAGRAM_SETUP.md`.
- Moving the database to Mumbai: `GO_LIVE.md`.
- A staging Supabase project when the plan allows, so the next change is not first tried on live.
