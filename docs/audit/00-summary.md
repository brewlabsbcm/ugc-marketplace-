# BCN platform audit: summary

## Verdict

The platform is further along than its reputation. Type check and build pass, 200 unit tests pass, every step of a campaign has code behind it (enquiry, brand account, brief request, casting, offers and counters, agreement, shipping, script, video review, invoice, payment, closure), the campaign and deal rules are enforced in the database, and the security basics are sound: no committed secrets, no unprotected admin route, no cross-account data access in tests. No feature was found Broken or UI-only.

What is wrong is narrower and more fixable than "weak":
1. The roles and several rules you decided are not what the code does (brand self-signup is live, admin has two roles not four, Cloudflare Stream does not exist, tokens are in five places).
2. A handful of real security and money-safety gaps, none verified as exploited: payout encryption silently falls back to plain text, a brand's page is sent the creator-pay estimate, a creator can edit their bank details without the "bank changed" warning, the admin sign-in code is logged, and the brand password reset very likely never works.
3. Hand-offs that should notify someone and do not: the brand is not told when a video is approved or a campaign changes, offers expire silently, a creator can close their account in the middle of agreed work.
4. Lifecycle pieces that exist nowhere: usage rights, revision limits, disputes, creator-initiated cancellation, TDS.
5. Habits that make every new change copy the old patterns: 75 hand-copied admin checks, no lint, no tests for the code that moves money, hand-edited generated types, 103 "missing migration" fallbacks that hide real errors, six prototype folders in the app repo.

## Where to read more

| Question | File |
|---|---|
| What exists, label per feature | 01-current-state.md |
| What is unsafe, ranked | 02-security.md |
| What makes the code hard to change | 03-code-quality.md |
| Every table, policy, query; proposed clean schema | 04-database.md and BCN-Database.docx |
| Every screen and flow with arrows | flows/BCN-Flows.html and BCN-Flows.docx |
| The lifecycle: every state, who moves it, failure paths | ../flows/campaign-lifecycle.md |
| Who may do what, today and proposed | ../flows/permissions-matrix.md |
| What I need you to decide | OPEN-QUESTIONS.md |
| What to fix, in which order | 05-fix-plan.md |
| What was deleted or moved | DELETIONS.md |

Note: documents 01 to 04 describe the repository as it was at the start of the audit (tag `pre-audit`). Phase 3 then moved the six prototype folders and the old documents into `docs/_legacy/` and removed some unused code; see DELETIONS.md. File paths of legacy documents in the evidence files may therefore point at their old location.
