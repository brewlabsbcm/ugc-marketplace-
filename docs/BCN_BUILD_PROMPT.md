# BCN: full build, in one go

## Source of truth
1. `BCN_PROTOTYPE_PROMPT.md`: flows, roles, money, structure, edge cases.
2. `BCN_DESIGN_DIRECTION_PROMPT.md`, `docs/prototypes/` (approved) and `docs/DESIGN-cal.md`: look, feel, motion, tokens.
3. `docs/audit/`: use it as evidence only. Take its security and database fixes that are still valid. Ignore anything the new flows replace.
Where older docs, CLAUDE.md or DECISIONS.md conflict with these, these win. List each conflict at the end.

## Decisions already made
- shadcn/ui is mandatory and used heavily. Never hand-build what shadcn provides.
- Icons: Radix Icons only, configured as shadcn's icon library at setup, used sparingly (theme toggle, close, chevrons, and only where text or a status dot cannot do the job). No lucide anywhere, remove it. If any shadcn component cannot use Radix Icons, tell me which and why.
- Toasts stay on sileo. Do not add Sonner.
- To-do is restructured, see "To-do" below.
- Inter is the typeface, kept as one token. No serif titles in the three panels. Landing pages untouched.
- No Admin Home. To-do is Admin's first screen, restructured as below.

## To-do (Admin first screen)
- Titled for the logged-in person only: it shows what needs them, nothing else.
- Grouped by what to do, not by internal type: Decide now (applicants, approvals, counters, signed agreements to check, invoices to pay), Overdue, and Waiting on others (collapsed by default).
- One row each: who or what, which campaign, how long it has waited, one main button. No tabs and no filters.
- Counts only for actionable items. Empty state says nothing needs them.
- Executors see their own campaigns. Super Admin sees their own plus unowned ones. Finance + HR sees payments and invoices only.
- Remove the current tabs, kinds list and clutter. Do not carry over the 21 internal kinds as visible categories.
- Accent `#f2802e` for fills with dark text. Text and links `#a84a07` light, `#f59a58` dark.
- Three admin roles: Super Admin, Finance + HR, Executor. Campaign owner is the creator of the campaign, transfer needs acceptance. No brand price or margin anywhere.
- Money lines: content fee, ad rights, posting. Maximum per creator is hidden from creators and brands.
- Brand comments, BCN approves videos, max 2 revision rounds. Brands cannot register. Creators verify email with a code.

## Safety rules (these do not change)
- Work on the branch `build/redesign`. Never push to or merge into main. Open a PR when finished.
- Never connect to, migrate or read the live Supabase project or production environment variables. If `.env.local` points at production, stop and tell me.
- Database work uses the staging project only. I will provide its URL and keys in `.env.local` or tell you if it does not exist. If staging is not configured, write the migrations and code anyway, apply nothing, and say so clearly in the report.
- Write migrations as new files. Never edit old migrations. Every migration must be safe to review before applying and reversible where practical.
- Never print secret values. Landing pages must not change.
- If something is truly unclear and blocks progress, make the safest reversible choice, log it in `docs/BUILD_DECISIONS.md` with the options, and continue. Do not stop for questions unless a decision would be destructive or irreversible.

## What to build
Build everything in the two prompts, in this order. Commit after each part with a clear message so I can review the history, but do not stop between parts.

1. **Foundation:** Tailwind and shadcn/ui (Radix Icons as its icon library) alongside existing CSS Modules, tokens, light and dark theme with no flash, app shell and navigation for all three panels, command menu for Admin, skeletons, motion, shared components, locked-step pattern.
2. **Accounts and roles:** three roles with permissions as in the prompt, staff and their passwords in the database (no passwords in environment variables), invite links, email code on staff sign-in, creator sign-up with email code, brand accounts created only from admin, brand enquiry to "create brand" with prefilled form, forgot password for all three account types, session ending on password reset.
3. **Campaign, brief and money:** campaign and brief creation, owner and transfer with acceptance, three money lines with the maximum, final delivery date with step due dates, the two approval switches, remove the old campaign budget and any brand price or margin fields.
4. **Creators and offers:** slots, direct invite and open to apply together, shortlisting with applicants side by side, brand approval sheet without amounts, offers with 48 hour expiry and a notice to both sides, one counter with reason, flag above maximum.
5. **Creator journey:** agreement sent and signed with amounts carried in, product and script in parallel, per-creator script edited in one place, video unlock rules, changes with a 2 round limit, brand comments to BCN first, ordered steps enforced in the server and database so nothing unlocks early.
6. **Invoice, payment and close:** invoice unlock rules, payment recording restricted to Super Admin and Finance + HR, bank details hidden from Executors, brand sees "Delivered", campaign closes only when every creator is paid or dropped.
7. **Edge cases:** every row in the "When things go wrong" table, pause freezing due dates, cancel settlement, late flags and reminders, drops, product issues.
8. **Audit fixes still valid:** mandatory payout encryption (fail instead of saving plain text), OTP not in email subject, rate limiting and CAPTCHA on public forms, the database holes DB-03 and DB-08, row level security gaps, health checks extended to all migrations, and anything else in the audit you judge still valid. Explain each one you skip.
9. **Cleanup:** remove screens and code replaced by the new flows, tidy the folder structure, put all docs in one place, update CLAUDE.md and design guideline files to match the new direction. Do not delete anything without listing it in `docs/DELETIONS.md` first.

## Quality bar
- Existing features keep working or are replaced by something better. Use the coverage list in the prototypes. Never drop a feature silently.
- Every state change checks who may do it and what must be done before, in the server and database, not only in the UI.
- Every state change tells the people who need to know.
- Animations use transform and opacity only, respect reduced motion. Skeletons, optimistic updates for small actions, paginated lists, no layout shift.
- Tests for permissions, step ordering, money calculations, offer expiry and ownership transfer.

## Checks before you stop
Typecheck, lint, all tests and build pass. Landing pages unchanged at 1440 and 390 wide. Contrast AA in both themes. No horizontal overflow. A scripted run of one full campaign from creation to close, in each role, against staging if available. State plainly what you could not verify: real-device speed, other browsers, anything needing the live Supabase, Resend, Meta or Slack.

## Deliver
1. The PR with a plain-language summary.
2. `docs/BUILD_REPORT.md`: what was built, what was skipped and why, conflicts found, decisions made in `BUILD_DECISIONS.md`, what I must do by hand (environment variables, applying migrations to staging and then live, Vercel settings), and a click-through checklist for me.

Then stop. Do not merge.
