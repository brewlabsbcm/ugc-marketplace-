# Cleanup log (Phase 3)

Branch: audit/cleanup. Every move or deletion is listed here with the reason and how to get it back. Nothing was pushed or merged. The state before the audit is tagged `pre-audit` (commit 29093af), so any file can be restored with `git show pre-audit:<old path>` or `git checkout pre-audit -- <old path>`.

Rule used: if it was not certain that something is unused, it was moved to `docs/_legacy/` and not deleted.

## Step 1: prototypes and old docs moved (no code touched)

| What | From | To | Why |
|---|---|---|---|
| Overhaul prototype (platform review, 10 pages) | `prototype/` | `docs/_legacy/prototypes/prototype/` | Static HTML, not referenced by app code, build, or config (checked: no import, no rewrite, no script). Kept because it holds the design decisions the owner signed off. |
| Admin rebuild prototype | `prototype-admin/` | `docs/_legacy/prototypes/prototype-admin/` | Same. Source for the admin rebuild. |
| Creator rebuild prototype | `prototype-creator/` | `docs/_legacy/prototypes/prototype-creator/` | Same. |
| Brand rebuild prototype | `prototype-brand/` | `docs/_legacy/prototypes/prototype-brand/` | Same. |
| Brand ideas prototype | `prototype-brand-ideas/` | `docs/_legacy/prototypes/prototype-brand-ideas/` | Options the owner has not yet picked from. |
| Campaign journey prototype | `prototype-journey/` | `docs/_legacy/prototypes/prototype-journey/` | Journey prototype, not built yet. `index.html` and `journey.html` overlap; not deduplicated because it is not certain which one is current. |
| Old decision log | `DECISIONS.md` (173 KB) | `docs/_legacy/DECISIONS.md` | Evidence, not instructions. |
| Old sitemap | `SITEMAP.md` | `docs/_legacy/SITEMAP.md` | Stale (16 Nov). The current route inventory is in `docs/audit/01-current-state.md`. |
| PRD and workflow PDFs | `docs/PRD.pdf`, `docs/workflow.pdf` | `docs/_legacy/product/` | May not match the code. |
| Platform review, rebuild status, QA test cases | `docs/PLATFORM_REVIEW.md`, `docs/REBUILD_STATUS.md`, `docs/QA_TEST_CASES.md` | `docs/_legacy/` | Dated status documents. |
| Archive | `docs/archive/*` (4 files) | `docs/_legacy/archive/` | Already marked as archive. |
| Go-live and Instagram setup | `docs/GO_LIVE.md`, `docs/INSTAGRAM_SETUP.md` | `docs/architecture/` | Still describe real setup; not verified against the live accounts. |

Side effects handled:
- `.gitignore` rules for the private logged-in screenshots (`before/*.png`, `*.jpg`) now point at the new folders. Those screenshots show test-account emails; they stay on disk, untracked and ignored. Checked that none were staged.
- `tsc --noEmit` still passes after the move.

## Step 2: unused exports deleted (code, no behaviour change)

Each name was searched for across app, components, lib, scripts, content, middleware and tests with a whole-word match. Every one had no importer other than its own definition. After the change: `tsc --noEmit` passes, 25 test files and 200 tests pass, `next build` passes (run with dummy Supabase env so it cannot reach the live project). Restore with `git show pre-audit:<path>`.

| Path | Deleted | Why it was safe |
|---|---|---|
| app/actions/health.ts | `resolveAllSystemEvents` | A server action no screen calls. Removing it also removes an owner-only endpoint nobody uses. |
| lib/emails/creator.ts | `shortlistedEmail`, `paymentCompletedEmail` | Templates never sent (the flow sends other emails). |
| lib/teamUpdates.ts | `invoiceSentUpdate` | The invoice Slack message is built inline elsewhere. |
| lib/data/brief.ts | `getApplicationsForBrief` (46 lines) | Replaced by the actions-tab queries. Also dropped the import of `CreatorDeliverables` it left unused. |
| lib/data/campaigns.ts | `listInvoices` | No caller. |
| lib/data/admin.ts | `getNotesFor` | `admin_notes` has no writer, so this read nothing useful. Table itself is kept for now (database decision). |
| lib/data/operations.ts | `getMessagesForBriefs` | No caller. |
| lib/data/options.ts | `OPTION_LIST_LABELS` | No caller. |
| lib/journeyStage.ts | `NO_DELIVERABLES` | No caller. |
| lib/languages.ts | `isRtlLanguage` | No caller. |
| lib/utils.ts | `makeId` and its counter | No caller. |
| lib/agreement.ts | `AGREEMENT_EFFECTIVE_DATE` | No caller (the agreement text carries its own date). |
| lib/auth/messages.ts | `OWNER_ONLY_MESSAGE` | No caller. |
| lib/animation/gsapConfig.ts | `EASE` | No caller (`EASE_SOFT` is kept and used). |
| lib/animation/useReveal.ts | `useRevealGroup` | No caller. |
| components/shared/MultiSelect.tsx | `SingleSelect` | No caller. |
| lib/types.ts | `CreatorInsert`, `CreatorUpdate`, `BrandInsert`, `BriefInsert`, `BriefCreator`, `AgreementAcceptance`, `BriefApplication`, `CampaignFinance` | Unused types. |
| lib/schemas/brief.ts, lib/schemas/campaign.ts | `BriefDetailsInput`, `OfferLine` | Unused types. |

Kept on purpose (unused by the UI but covered by tests; deleting means rewriting tests): `brandBriefStatus`, `brandNextStep`, `brandBriefPhase` in lib/nextStep.ts, and `EMPTY_TRACKING` in lib/tracker.ts. They go with the lifecycle rebuild in Phase 6.
