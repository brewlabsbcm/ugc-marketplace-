# Build decisions

Choices made without stopping, each with the options and the safest reversible pick. Newest at the bottom.

## 1. Tailwind without its reset
Options: (a) full Tailwind with preflight; (b) Tailwind theme and utilities only, no preflight. Chosen (b). Preflight resets every element and would change the landing pages. Utilities only apply where a class is written in a panel component. Reversible: add the import back.

## 2. Panel theme is scoped, not global
Panel tokens live in styles/tokens.css under `[data-panel]` (the one token file). The PanelShell sets `data-panel` on its frame and on `<body>` while mounted, so dialogs and menus rendered in the body read the same tokens. Landing pages never have the attribute. The old `--bcm-*` and `--lp-*` names the existing panel stylesheets read are remapped inside `[data-panel]` so the 74 existing CSS modules adopt the new look without being rewritten.

## 3. shadcn icon library
`components.json` sets `iconLibrary: "radix"`, but the CLI (4.x) still wrote lucide imports into 7 generated components. They were switched by hand to `@radix-ui/react-icons` (Cross2Icon, MagnifyingGlassIcon, ChevronDownIcon, ChevronUpIcon, ChevronRightIcon, CheckIcon, DotFilledIcon). No shadcn component used here lacks a Radix equivalent. Radix Icons has no direct "circle" outline; DotFilledIcon stands in for the radio and menu radio dot.

## 4. Staff are rows, no env accounts
Dhruv and Nupur are seeded as Super Admins by migration 0064 with no password. They set it from the "Forgot password" link. Sid and Kirtan are invited from Team and roles. Nobody is built in, so the last Super Admin is protected by a trigger instead.

## 5. Staff reset reuses the invite token
The one-time link carries the time the current password was set, so it stops working after one use. Setting a password also stamps `session_valid_after`, which ends every earlier session. No new table.

## 6. ADMIN_EMAIL_CODES=off kept
The prompt says staff sign in with password plus an email code. The existing off switch (for when email is down) was kept because removing it can lock every Super Admin out. System health shows when it is on. Remove it by deleting `emailCodesEnabled` if you want codes to be mandatory.

## 7. Creator email code uses a signed cookie
The code's HMAC rides in a signed httpOnly cookie for 10 minutes; no table. First submit emails a code, second submit (with the code) creates the account. Five tries per code.

## 8. Enquiry visibility
The prompt does not say who sees enquiries. Super Admin and Executor (the roles that create brands) receive enquiry emails and see the list; Finance + HR does not.

## 9. Helper functions: closed to anon, kept for signed-in users
Audit DB-05 asked to revoke execute on the helper functions. Row policies and triggers call them as the signed-in caller, and `is_admin()` is evaluated by policies anonymous visitors can reach, so revoking everything could turn reads into errors that cannot be tested without staging. Migration 0067 closes `creator_can_invoice`, `campaign_blockers`, `creator_has_script`, `creator_has_approved_script`, `creator_accepted_on_brief` and `creator_on_campaign` to anon and public only, and leaves `is_admin()` alone. Tighten further to service role only after staging tests.

## 10. Bank change stamp covers bank name, account number, IFSC and UPI id
The database now sets `bank_changed_at` on any of those changing (0067). The app no longer needs to remember to. It does not reset the verified flag: the existing guard forbids a creator changing it, and BCN marks it by hand.

## 11. Rate limits fail closed on sign-in paths only
Keys starting `login:`, `reset:`, `staff-password:`, `apply-code:` refuse for 30 seconds when neither Upstash nor the database counter answers. Other forms keep the one-server fallback so a database blip does not stop creators applying.

## 12. CAPTCHA on the creator apply form, not the landing contact form
Cloudflare Turnstile (server check in `lib/captcha.ts`, widget in `components/shared/Turnstile.tsx`) guards the step that emails a code. It is off until both keys are set. The landing contact form and brand enquiry form are on the landing page, which must not change, so they are covered by the rate limit only. Known limit: the token is single use, so after a failed first attempt the creator may need to reload the page to get a fresh check. Allowing the Turnstile host in the CSP was added to `next.config.mjs`.

## 13. Skipped audit items
- SV-13 sign-out as POST: skipped. `/auth/signout` is reached by redirects from pages that find an invalid session, which need GET. Cross-site requests are already refused by the `sec-fetch-site` check. Revisit if a forced-sign-out nuisance is reported.
- M-9 stricter CSP without `unsafe-inline`: done later, see 16.
- Agreement route access for Executors on other people's campaigns: not changed here; the route lets any admin role open an agreement file. Tracked for the campaign scoping pass.

## 14. Icons: Radix for panels, original drawings for the public pages
Two instructions meet: "Radix Icons only, no lucide anywhere" and "landing pages unchanged". Radix icons are a different drawing, so swapping them into the landing page or its contact form would change it. Options: (a) Radix everywhere, accept a small visual change on the public pages; (b) Radix in panels, and the public pages keep the same drawings as inline components. Chosen (b). `lucide-react` is removed from the project. `components/shared/glyphs.tsx` holds the 16 drawings the public pages and the form controls they render use (copied once, no package). To go to (a), change the bodies in that one file. Radix has no exact match for a few panel icons: ShieldCheck, BadgeCheck, CheckCircle2 use CheckCircledIcon; PartyPopper uses StarIcon; Package uses ArchiveIcon; Compass uses GlobeIcon; WifiOff uses CrossCircledIcon; UserCheck uses PersonIcon; FileSignature uses FileTextIcon; BadgeIndianRupee uses DotFilledIcon (no rupee glyph exists). All shadcn components use Radix Icons.

## 15. Brands ask for a campaign in one box; the old brief form is refused, not deleted
`requestCampaign` saves the text as an enquiry linked to the brand (`leads.converted_brand_id`) and emails the people who handle enquiries. The three brand actions that wrote briefs now refuse on the server. Their code and the brand-mode paths of the shared `CreateBriefForm` stay until a later pass, because admin's New brief screen shares that form.

## 16. One owner per campaign; the per-brief "Run by" is gone
The prompt gives a campaign one owner who changes only by an accepted transfer. The per-brief dropdown contradicted that, so it is removed from the screen. `setBriefOwner` is limited to Super Admin and nothing in the screens calls it now.

## 17. Revision counting verified
Earlier note "not verified whether the app increments `deliverables.revision` on resubmission": verified in migration 0016 (`guard_deliverable_transition` sets `revision = old.revision + 1` on a creator's resubmission), so the two-round trigger in 0066 counts what it should.

## 18. Offers: 48 hours fixed, accepting above the maximum is a confirmed act
The hours field on sending offers is ignored and every offer lasts `OFFER_HOURS` (48). Accepting a creator's ask that is above the hidden maximum needs an explicit confirmation in the panel; a counter above the maximum is refused. Both are in `answerCounter`. The maximum is read on the server only and is shown on BCN's admin pages only.

## 19. Video unlock is enforced in the database for creators only
Migration 0068 refuses a creator-session video insert until the agreement is signed and checked, and the product is delivered (when the brief sends one). Admin and the service role are not held by it, so BCN can record a video received another way. A dropped creator is also refused.

## 20. Brand script approval is not built, so its switch is not enforced
The prompt has a per-brief switch for the brand approving scripts. Nothing in the app lets a brand approve a script (the old brand script review was removed in migration 0016), so enforcing the switch would block every video on a brief that turns it on. The switch is stored in brief_plan, hidden from the money panel, and not enforced in migration 0068. Building the brand script screen is open work; once it exists, add the clause back in 0068 style (a new migration) and show the switch.

## 21. Brand script approval is built (replaces decision 20)
Migration 0069 holds a script at `pending_brand` while the switch is on; the creator's row policy hides it and the video insert needs an approved script. Turning the switch off releases waiting scripts to their creators.

## 22. Ad rights start the day the last video is approved
Options: acceptance date, approval date, payment date. Approval is when the brand has something to run. An extension adds its months to the end. Change `adRightsEnd` in lib/data/creatorExtras.ts to move it.

## 23. An extension is agreed in the creator's portal
The creator's Accept, with its time, is the new small agreement. Finance + HR records the payment with a UTR, outside the campaign invoice.

## 24. One date per brief
The final delivery date and the brief's deadline are the same date; saving money and dates writes both. Step dates are worked back from it. When the video date worked back is already past, the creator gets their usual turnaround instead.

## 25. Resume moves whole days
The campaign date, brief deadlines, final delivery dates and video dates move by the days on hold (India dates). Open offers get back the exact time.

## 26. Money lines do not price statics
The prompt has three lines and no static fee. A brief with statics keeps its own counts and budget; offers still take a fee per static.

## 27. A paid revision joins the same invoice
It adds to the creator's deal, so it appears as its own invoice line. It is refused once they have invoiced.

## 28. Rejected applicants are emailed
The prompt marked this "to confirm"; "every state change tells the people who need to know" settles it. Remove `applicationRejectedEmail` from app/actions/review.ts to turn it off.

## 29. One ask per job
A creator can suggest a different fee once, even when BCN's counter is not marked final.

## 30. Signed means checked
Only BCN accepting the signed copy counts. Rows already stamped by an upload are not changed, so imported history is not disturbed.

## 31. What an Executor can open
Their own campaigns, one being handed to them, and a brand's request nobody owns yet.

## 32. "Requested by brands" shows the requests in Leads
A brand's request is stored as an enquiry, so the Campaigns tab that listed campaigns with the status `requested` was always empty. Options: (a) remove the tab; (b) list the open requests there as well as in Brands, Leads; (c) create a `requested` campaign for each request. Chosen (b): nothing new is stored, and (c) would let a brand create campaigns. Closing a request in Leads removes it from the tab. Finance + HR do not read enquiries, so they do not see the tab.

## 33. Bank numbers are not sent back to the creator
The payment form now gets only the last four of the account and PAN, so changing anything means typing both in full again. The invoice still prints the PAN, which an invoice needs.

## 34. What a dropped creator leaves behind
Videos BCN had approved stay. Anything still waiting or sent back leaves the brand's pages and the System health count, and takes no new brand comment. Nothing is deleted.

## 16. Scripts allowed by nonce, not `unsafe-inline`; every page renders per request
An outside scan of the live site flagged `script-src 'unsafe-inline'` (and PCI DSS 6.4 with it). The policy is now built per request in `middleware.ts` (`lib/csp.ts`): a new nonce on every response, which Next.js puts on its own scripts, plus `'strict-dynamic'` so scripts those load (Turnstile) still run. The two inline theme scripts (`lib/themeBoot.ts`, `components/home/theme.ts`) are allowed by the hash of their text, worked out at runtime, so the landing components did not change. Cost: a nonce cannot be baked into a page built ahead of time, so `app/layout.tsx` calls `connection()` and `/` and `/brands` lost `force-static`; every page is now rendered on each visit instead of served from Vercel's cache. `loadReels` reading the disk at runtime already worked on the live `/login`. Also: `vercel.live`/`vercel.com` are allowed on preview deployments only; `upgrade-insecure-requests` on Vercel; blocked items are reported to `/api/csp-report`, which logs origin and path only (no query strings) and stores nothing. Left as they were: `style-src 'unsafe-inline'` (React style attributes need it; it runs no script) and `media-src https:` (creators' sample video links can be on any host). To undo: restore the static CSP in `next.config.mjs`, drop the policy from `middleware.ts` and `connection()` from the root layout.
