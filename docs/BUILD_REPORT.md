# What is open

Updated 10 December 2026. Only what still needs doing or watching. Finished work and past audits were removed; the code and `BUILD_DECISIONS.md` say how things work now.

## Left to do after going live (10 December 2026)

The database update (0064 to 0069) is applied on live and the new code is deployed. Test records were removed, so make new ones with names starting `[TEST]`.

1. Nupur: "Forgot password?" on the sign-in page, once. Then invite Kirtan from Settings, Team and roles.
2. Remove `ADMIN_DHRUV_PASSWORD_HASH` and `ADMIN_NUPUR_PASSWORD_HASH` from Vercel.
3. Delete the data copies on the Desktop (`UGC-backup-before-...`) once the site has been checked. They hold personal data.
4. If creators saved bank details before the encryption key existed, run `scripts/encrypt-payouts.mjs` once.
5. System health: set the fee on the agreed deals that have none, before those creators invoice.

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

- Signing in, emails and the daily jobs have not been tried on live. The app was walked through on a local stand-in.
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
