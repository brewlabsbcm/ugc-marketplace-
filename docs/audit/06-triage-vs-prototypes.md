# Audit triage against BCN_PROTOTYPE_PROMPT.md and the approved prototypes

Written 2026-12-09 on branch `audit/triage-vs-prototypes`. This is a list for the owner. Nothing in it is built, fixed or decided.

## How to read this

Source of truth for the comparison: `docs/BCN_PROTOTYPE_PROMPT.md` (cited as "Prompt", with line numbers where I have them), the approved prototypes in `docs/prototypes/` (admin.js, creator.js, brand.js, coverage.html, conflicts.html) and `docs/BCN_DESIGN_DIRECTION_PROMPT.md`. The audit is evidence, not instruction.

Three groups:

- **A. Still needed regardless.** The finding is true whatever the flows look like, and the fix is needed as written or with a small adjustment (noted).
- **B. Replaced by the new flows.** The prompt or a prototype removes the feature, answers the question, or redefines the behaviour, so the audit item should not be built as written. Where a part of the item survives it is said in the reason.
- **C. Conflicting.** The audit recommendation, an open-question option, or a standing owner decision contradicts the prompt or the design direction. These need the owner. Each one has a question at the end.

Aliases: security M1 to M20, SV, DB and DU ids point at the same underlying problem in several documents. They are merged into one row with the alias list. Fix-plan migrations are written FP-M1 to FP-M7 here so they are not confused with security M1 to M20.

What I read in full: 00-summary, 01-current-state, 02-security, 03-code-quality, 04-database, 05-fix-plan, OPEN-QUESTIONS, DELETIONS, PROGRESS, docs/flows/campaign-lifecycle.md, docs/flows/permissions-matrix.md, the finding lists in work/wiring-audit.md, work/server-audit.md, work/db-audit.md and work/db-usage.md (ids and titles), and the Prompt.
What I only skimmed or matched by id: the long evidence sections of the work/ files, BCN-Flows.md, docs-review.md, prototypes-review.md, rls-test-results.md, the docx exports (same content as the md files). Not verified: anything that exists only in those files and has no id in the consolidated documents.
Not verified at all: whether the Prompt says anything about who sees enquiries, about closing a creator account, about static posts versus videos, or about the 15-day pay promise. The Prompt text I re-read does not mention them, so they are marked as open rather than assumed.

Numbering gaps in the audit: H3 and B9 do not appear in the documents (Not verified why; probably merged or dropped).

---

## A. Still needed regardless of the redesign

### A1. Security and database (fix plan Step 1 and Step 2)

| ID (aliases) | Item | Why it stands | Adjustment |
|---|---|---|---|
| H1 (SV-01, DB-03, DU-02) | Payout, PAN and Instagram token encryption fails open to plain text | Prompt line 65 and the invoice rule need bank details to exist; they must be stored safely | None |
| H2 (DU-04, B3) | Brand page receives `estimated_pay`, `max_budget`, `owner_email` | Prompt: brands see no price, margin or billing; the hidden maximum must never reach a brand or creator browser | Stronger: select explicit columns, brand payload has no money at all |
| H4 (DB-03, DU-06, B5) | Creator can edit bank details without raising `bank_changed_at` | Money still paid to creators | None |
| H5 (SV-02, S2) | Admin sign-in code in email subject and logs | Prompt keeps a code by email on staff sign-in and adds one for creators | Apply to every code email, not only admin |
| H6 (DU-01) | Brand password stamp probably never saves | Prompt keeps forgot password for brands | None |
| H7 (DU-03, B13, SV-15) | Authorization is app code on the service role, no DB backstop, no tests | Applies to every role in any design | Tests are written per the Prompt's three roles |
| M1 (SV-03, S3) | No CAPTCHA on public forms | The new "Request a campaign" box and the creator apply form are public | Add the new forms to the scope |
| M2 (SV-04, DB-05) | SECURITY DEFINER helpers callable by anon | Independent of flows | None |
| M3 (DB-02, SV-23, B4) | Account status not enforced in the database | Independent of flows | None |
| M4 (SV-05, S6) | No sign-in alert on admin login | Staff sign-in remains | None |
| M5 (SV-06, S7) | Sessions survive password reset, 12 hours | Prompt keeps forgot password for staff | None |
| M7 (SV-08) | Test-account script can create an owner on whichever DB `.env.local` points at | Independent | None |
| M8 (SV-09) | Rate limiting fails open, no signed-in limits | Independent | None |
| M9 (SV-10) | CSP allows inline scripts, no HSTS | Independent | None |
| M10 (DB-06, DB-07) | Brand JWT reads payment and commercial timestamps; creators and brands read staff emails and `request_note` | Prompt: brands never see billing | Stronger |
| M11 (DB-08) | Creator can insert an application with any status or a fee | Prompt: creator applies at the shown total or asks once for a different total | Rewrite the check for the one-ask rule, keep the principle |
| M12 (DB-09) | No DB uniqueness on emails | Independent | None |
| M13 (DB-10, B1) | No admin identity in the database | Needed; the Prompt answers how (invite link, password hashed in the database) | The role count in the fix changes, see C |
| M14 (DB-11) | Status transitions only partly in the database | Prompt: ordered steps, nothing automatic except offer expiry | Write the rules from the Prompt's step order, not from lifecycle P1 to P15 |
| M15 (DB-12, part) | SD trigger forges the service role mid transaction | Independent | The `commercial_rate` text part is in B |
| M16 (DU-12, B12) | No way to delete personal data | Prompt silent (Not verified) | None |
| M17 (WR-21) | Brand can use the portal without setting a password | Brand accounts are made by admin, so the first-login path matters even more | None |
| M18 (DB-14, B8) | Migration state unknowable, health checks stop at 0052 | Independent | None |
| M19 (WR-03, D5, P11) | Creator can close account with live commitments | Prompt silent on closing an account (Not verified); the "when things go wrong" table covers drops, not self-closure | Re-check against the table |
| M20 (DB-01, test L-3) | Brand writes BCN-only brief columns including `script_link` | Prompt: brands do not write briefs | Simpler: deny brand brief writes entirely |
| L-4, L-5, L-6 | Extras from the local RLS test run (02-security.md) | Database level, independent | None |
| SV-11 | Password change without current password; weak minimum | Independent | None |
| SV-12 | Cron secret compared with `!==` | Independent | None |
| SV-13 | Sign-out is a GET | Independent | None |
| SV-14 | Unbounded inputs on the public application | The creator apply form remains | Add the new email-code step |
| SV-16, SV-17, DB-26 | Agreement upload ids, redirect to a creator-supplied link, backdated acceptance | Prompt step 6 keeps an agreement sent, signed and checked (line 75) | Re-check against the prototype's agreement screen |
| SV-18 | `brief-references` route has no brand status check | Independent | None |
| SV-19, CQ-16 | Stale comments | Independent | None |
| SV-20, DU-16 | Public `reportClientError` and `emailHasAccount` | Independent | None |
| SV-21, S4 | Timing difference and "already has an account" answers | Creator email-code sign-up adds a new enumeration surface | Include it |
| SV-22 | Local sign-in code printed to terminal | More code emails in the Prompt | None |
| SV-24 (part) | `ADMIN_SESSION_SECRET` has no length check | Session signing still needs a secret | The built-in admin emails part is in B |
| SV-25, CQ-10, DU-07 | Non atomic multi step writes | Independent | None |
| SV-26, CQ-20 | Dependabot covers npm only | Independent | None |
| DU-05 | Creator's full bank account and PAN sent to the browser | Independent | None |
| DU-08 | Ignored write errors (ban failure only logged) | Independent | None |
| DU-09, DU-10 | Unbounded reads, N+1 | Independent | None |
| DU-13, DB-16, B11 (part) | Dead schema, columns and tables | The Prompt removes the old campaign budget field, which adds to the list | Re-derive the list after the new schema |
| DU-14, CQ-06, WR-11, D15 | 105 `isMissingSchema` fallbacks | Independent | Only after the schema is confirmed |
| DU-15, WR-26, CQ-14 | Duplicate `setBrandPassword`, about 25 unused exports | Independent; the Phase 3 commit 9f96ecd already removed some | Re-run the unused-export check |
| DU-17 | Storage orphans after failed insert | Independent | Video hosting is out of scope (Prompt), other uploads remain |
| DU-18 | Duplicate reads in one request | Independent | None |
| DB-17, DB-18, DB-19, DB-20, DB-21, DB-22 (B10), DB-23, DB-24, DB-25, DB-27, DB-28, DB-29 | Unbounded arrays, deliverable edge cases, policy hygiene, referential gaps, indexes, retention, signup setting, anon-readable category table, Instagram not bound to profile, `campaign_stats`, seed re-run, bucket config | Database hygiene, independent | DB-18: align with the 2 round limit |
| DB-13, CQ-08 | Types file hand edited | Independent | None |

### A2. Code quality, tests and process

| ID | Item | Why it stands | Adjustment |
|---|---|---|---|
| CQ-01 | No tests for money and status code | Prompt demands rule enforcement; the Definition of Done in 05-fix-plan stays | Tests written for three roles |
| CQ-02 | Lint does not exist | Independent | None |
| CQ-03 | Hand copied guards, result types, password helpers | One role wrapper is still the fix | Wrapper is written for three roles, not four |
| CQ-05, WR-23 | Oversized files | Independent | None |
| CQ-09 | Mixed validation | Independent | None |
| CQ-11 | Many service role clients per action | Independent | None |
| CQ-12, WR-19 | Email fire and forget, no outbox, silent no-op without key | The Prompt adds many emails (creator on approve or reject, brand on approvals and new videos, offer expiry to both sides), so an outbox matters more | None |
| CQ-15 | Client supplied `brandId` beside `briefId` | Independent | None |
| CQ-17, WR-22 | Missing loading and error states | The design direction requires skeletons | None |
| CQ-19 | Hardcoded support address in 9 places | Independent | None |
| CQ-21 | Two dev dependencies with advisories | Independent | None |
| WR-10 | Missing guards: agreement before acceptance, shipping before signing | Prompt line 76 to 77 enforces ordered steps | Same intent, rules taken from the Prompt |
| WR-20 | Odia font missing | Prompt: native script languages | None |
| WR-25 | CLAUDE.md stack list wrong (Cloudflare Stream, GSAP) | Docs need a rewrite whatever is built | Rewrite to the Prompt and design direction |
| WR-16, D10 | Product name versus "blackcoffee network" in 87 places | Name already decided as BCN (memory note); Prompt does not touch it | None |
| D5 | Creator closes own account | See M19 | Open |
| D15 | Missing migration fallbacks | See DU-14 | Open |
| L7 | Reopening a completed campaign | Prompt has no reopen rule (Not verified) | Open |
| L9 | The 15 day pay promise | Prompt silent (Not verified) | Open |
| B2 | Brand write allow-list | Becomes "brands write no brief columns" | Smaller |
| B7 | Static posts | Prompt speaks of a content fee per video only (Not verified) | Open |
| B10, B12, B13, B8 | Retention, erasing data, where authorisation lives, migration process | Independent | None |
| S1, S2, S3, S4, S6, S7, S10 | Payout key, code in logs, CAPTCHA, enumeration, alerts, session length, owner checks | See the matching findings | None |
| F1, F2, F3, F4, F5 | Staging DB, Mumbai move, existing roster, legal text, Instagram approval | Independent of design. F4 legal text must reflect the Prompt's ad rights line and the TDS and GST scope decision | None |
| Fix plan: server action layer, payout encryption, Instagram, system health, tests and CI, scripts, documentation rows | See 05-fix-plan section 1 | Independent | Documentation row waits for the new CLAUDE.md |
| Fix plan Step 1 (all eight items) | Critical security | All of H1, H2, H4, H5, H6, M2, M7, M17, M20 stand | M20 becomes "deny all brand brief writes" |
| Fix plan Step 2 (permission tests, brand allow list, status in policies, unique emails, application policy, fallbacks, migration process) | Database and permissions | Stand | The "four roles and one withAdmin" bullet is in C |
| Fix plan Step 5 (loading states, ESLint in CI, Dependabot, HSTS, CSP, rate limits, retention, data erase) | Polish and production readiness | Stand | None |
| FP-M1, FP-M6 (outbox part), FP-M7 | Security migration, notification outbox, final cleanup | Stand | FP-M7 waits for the new schema |
| Definition of done (05-fix-plan section 4) and "what I need from you" items 1 to 4 | Process | Stand | Item 1 changes: many questions are answered by the Prompt, see B |

---

## B. Replaced by the new flows

### B1. Findings and fix-plan items

| ID (aliases) | Item | Replaced by | Part that survives |
|---|---|---|---|
| WR-01, D1 | Self serve brand sign up is live | Prompt line 24: brands cannot register; only admin creates a brand; `/brand/signup` is removed | Remove the page and the `brandSignUp` action |
| WR-04, D3 | Video "upload" is a pasted link; storage decision; Cloudflare Stream in docs | Prompt out of scope: video file hosting, keep pasted links | WR-25 doc mismatch stays in A |
| WR-05 | Usage rights are not a product feature | Prompt line 65 to 66: ad rights line, 1, 3, 6 or 12 months, with expiry and extension as a new small agreement | The wider fields are in C (D4) |
| WR-06, D7, P1 | Enquiry cannot become a brand | Prompt line 116: "Create brand" from an enquiry fills the form. It is listed as a "to confirm" item | Needs owner confirmation |
| WR-07, D6, P2 | Brand not told about key events | Prompt "to confirm" item: brand emails on approval waiting and new videos | Which emails is the to-confirm item |
| WR-08, D13, P4 | Offers expire silently | Prompt: 48 hour expiry, both sides told, slot reopens | None |
| WR-27 | Offer accept alerts BCN only by Slack | Same offer rules: both sides told | Check Slack-unset case |
| WR-09, CQ-04 | Statuses defined but never set | The lifecycle is rebuilt from the Prompt; the dead values go with the old model | Remove during the schema rebuild, not before |
| WR-13 (part), WR-14, CQ-07 (part) | 48 hardcoded hex, 458 px lines, 45 inline styles | The restyle of the three panels replaces them | Keep a build check that forbids hardcoded colours in panels |
| WR-18, CQ-13, D12 | Legacy screens still shipped (`/admin/briefs`, `/admin/briefs/requests`, finance and action-required redirects) | New panels in the prototypes | Delete after the replacement exists |
| WR-24 | Product return is a flag only | Prompt line 92: product late, lost or damaged, BCN marks it and reships, due dates move | None |
| WR-15, D17 | Brand and creator settings are thin; brand settings scope | Lean Brand panel in brand.js (settings, sign in); Prompt line 104 lists Settings for roles | Not verified that the prototype keeps contact edit |
| D18 | The admin To do list | Prompt and admin.js define the To-do entry screen | Build to the prototype |
| WR-02, H8, D2 (part) | Money gated for any team member | Prompt: three roles with Finance + HR seeing payments | The need to gate money stays, see C for the role count |
| L1, P7 | Revision limit | Prompt line 77: at most 2 rounds | None |
| L2, P9 | Late work and late payment alerts | Prompt "when things go wrong": reminder a day before due, red on the due date | The audit's 3 days overdue rule is replaced |
| L3 | When creators are paid relative to the brand | Prompt: brands see no billing, so this dependency is gone | Inference, owner to confirm |
| L4, P12 | Creator cannot continue after agreeing | Prompt table: BCN decides; no automatic action | The "I can no longer do this" button is not in the Prompt |
| L5, P13 | Brand cancels after agreement | Prompt: brand cancel is settled per creator | Cancellation fee terms still the owner's |
| L8, P6 | Does the brand approve videos | Prompt: no, comments only; BCN approves | Delete `pending_brand` values |
| P3, D16 | Offer automatic after brand approval | Prompt flow: slots, brand approves creators and scripts through switches, offers with 48 h expiry | Follow the Prompt order |
| P5 | Wrong-order guards | Same rule as WR-10 (A), taken from Prompt line 75 to 80 | Recorded in A |
| P8 (part) | Usage rights fields, duration and paid ads | Prompt ad rights line covers duration and expiry | Exclusivity and territory in C |
| P15 | Reopen needs a reason | Not in the Prompt (Not verified) | Open, see A (L7) |
| B1 | How staff exist in the database | Prompt: invite link, password hashed in database, none in env vars, password plus email code | Decision is made, the work is in A (M13) |
| B6 | One source of price | Prompt money model: three lines plus hidden maximum; old campaign budget field removed | Retire `commercial_rate` text, `estimated_pay`, `max_budget` |
| B14, FP-M5 | Merge the four deal tables | Slots, offers, ask once and expiry are a different state model | Redesign the state machine from the Prompt before any merge |
| DU-11 | Applicants hold a real login before approval | Prompt: creators verify email with a code before the account exists | The status check in policies stays in A (M3) |
| DU-19, SV-24 (part), S9 | Env-var owners cannot be revoked; built-in admin emails in code | Prompt: staff in the database, no passwords in env vars, four named Super Admins | A last Super Admin guard still needed |
| DB-12 (part) | `commercial_rate` text | Three money lines | None |
| FP-M2 | Staff in database, role from table | Needed, but built for three roles, see C | None |
| FP-M4 | Columns for new lifecycle (usage rights, static type, TDS and currency, lead to brand link) | Usage rights columns and lead link follow the Prompt; TDS and currency are out of scope | TDS column in C |
| Fix plan rows: Creator application and approval; Brand enquiry to brand account; Campaign lifecycle; Deals, offers and negotiation; Video submission and review; Notifications and To do; Admin, Creator and Brand panel screens | Module verdicts | The Prompt defines these flows | "Keep" verdicts for approval and offers no longer hold |
| Fix plan Step 3, flows 1, 2, 3, 4, 5, 9, 10 | Lifecycle build order | Replaced by the Prompt's own order (lines 75 to 80) | Flow 10 outbox stays in A |
| Fix plan Step 4 | Panels | Replaced by prototypes | Split CreatorJourney.tsx is moot once screens are rebuilt |

### B2. Open questions the Prompt already answers

D1, D3, D6, D7, D12, D13, D14 (creator email on approve or reject is a to-confirm item), D16, D18, L1, L2, L3, L4, L5, L8, B1, B3, B6, B14 (answered differently, see B above). These do not need to be asked again, except where marked "owner to confirm".

---

## C. Conflicting

| ID (aliases) | Audit position | Prompt or direction position | Citation |
|---|---|---|---|
| H8, WR-02, D2, B1 (options), permissions matrix, FP-M2, Step 2 first bullet | Four roles (owner, business founder, HR with finance, executor) | Three roles: Super Admin, Finance + HR, Executor; Super Admins are Dhruv, Nupur, Sid and Kirtan | Prompt roles section; CLAUDE.md of the audit engagement lists four, and it is evidence only |
| docs/flows/permissions-matrix.md | Full four role matrix | Three roles | Same |
| M6, S5 | Who sees leads and their budgets, options written for four roles | Enquiries reach admin; who sees them is not stated (Not verified) | Prompt line 24 |
| D4, P8, Step 3 flow 6, FP-M4 (usage rights) | Per brief usage duration, paid ads, exclusivity, territory, whitelisting | Out of scope: exclusivity and raw footage fees; ad rights line only | Prompt out of scope list and money section |
| Q-TDS, FP-M4 (TDS and currency), Step 3 flow 7 | TDS, GST and currency on invoices | Out of scope | Prompt out of scope list |
| L6, P14 | Issues and disputes record with Slack and To do | Dispute handling is out of scope | Prompt out of scope list |
| D8, WR-12 | Replace lucide with a small local SVG set | Design direction allows lucide sparingly | docs/BCN_DESIGN_DIRECTION_PROMPT.md; the later build prompt says Radix Icons only, which is a third option, see question 6 |
| D9, WR-13 (landing part), CQ-07 | Move the landing `--lp-*` palette into the one tokens file | Design change is inside the three panels only; landing pages must not change | Owner instruction in this session |
| D11, WR-17, CQ-18 | Replace hardcoded landing numbers and meme placeholders | Landing pages are not to be changed | Same |
| Fix plan row "Public landing and brands pages" and Step 4 "Public" bullet | Small refactor of landing and stats from data | Landing untouched | Same |
| Fix plan row "Design system and tokens", Step 5 first bullet | Named themes, local SVG icons | Cal neutrals, #f2802e accent, light and dark, lucide or its replacement per question 6 | Design direction, docs/prototypes/design-system.html |
| Fix plan row "Brand panel screens" (D17) | Brand settings beyond a password form | Lean Brand panel; brands do not write briefs | Prompt line 110 to 111; the audit's brand brief create flow also conflicts |
| Fix plan row "Admin sign-in and sessions" (keep custom cookie design) | Keep the design, fix the code | Staff passwords in the database with invite links, none in env vars, password plus email code | Prompt staff section |

### Questions for the owner (each with a recommendation)

1. **Roles.** Replace the audit's four roles with the Prompt's three everywhere (matrix, tests, migrations). Recommendation: yes; the Prompt wins.
2. **Who sees enquiries and their budgets (S5, M6).** Options: Super Admin only; Super Admin and Executor; all admin roles. Recommendation: Super Admin only, until the Prompt says otherwise.
3. **Usage rights beyond the ad rights line (D4).** Options: ad rights line only; add exclusivity and territory later. Recommendation: ad rights line only, as the Prompt says.
4. **TDS, GST and currency on invoices.** Recommendation: leave out of the build, but keep a note in the legal text (F4) so it is not forgotten.
5. **Disputes (L6).** Recommendation: no issues table now; BCN handles them by message, as the Prompt says.
6. **Icons.** Three positions exist: the audit (local SVG set, no lucide), the design direction prompt (lucide sparingly) and docs/BCN_BUILD_PROMPT.md (Radix Icons only, lucide removed). Recommendation: the build prompt, since it is the latest instruction, but the owner should confirm it replaces the design direction.
7. **Landing items (D9, D11, CQ-18).** Recommendation: leave the landing untouched in this build; queue the stat and palette fixes separately.
8. **Brand settings (D17).** Recommendation: password and sign in only, as in brand.js.
9. **Enquiry to brand, creator email on approve or reject, brand emails, owner reassign (the Prompt's own "to confirm" items).** Recommendation: yes to all four, as the prototypes assume.

---

## Count

Counts are by row group in this file, not by raw audit id, because several ids point at one problem.

- A: 79 table rows in A1 and A2 (each row can hold several ids).
- B: 35 table rows in B1, plus 18 open questions answered in B2.
- C: 13 conflict rows and 9 owner questions.

## Not done in this task

No code was changed, nothing was fixed, no database was read, no migration was run.
