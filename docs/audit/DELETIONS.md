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
