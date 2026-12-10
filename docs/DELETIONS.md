# Deletions on build/redesign

Every removal is listed here, with the reason and what replaces it.

| Item | Where | Why | Replaced by |
|---|---|---|---|
| Brand self-sign-up page | app/brand/signup/ | Brands cannot register (prompt, Accounts) | Enquiry, then admin "Create brand" |
| Brand sign-up form | components/brand/SignupForm.tsx | Same | Same |
| `brandSignUp` action | app/actions/brand-auth.ts | Same | `createBrand` in app/actions/brand.ts |
| `ROUTES.brand.signup` and its middleware entry | lib/routes.ts, middleware.ts | Page removed | None |
| Built-in admin accounts in code and env vars | lib/admin/credentials.ts, `.env.example` (ADMIN_DHRUV_PASSWORD_HASH, ADMIN_NUPUR_PASSWORD_HASH) | No passwords in environment variables (prompt, Accounts) | Staff rows in the database (migration 0064) |
| Admin password hashing script | scripts/hash-admin-password.mjs, `admin:hash-password` in package.json | Env var hashes are gone | Invite and "Forgot password" links |
| `getOwnerSession`, `getOwnerEmails` | lib/admin/guard.ts, lib/admin/staff.ts | Two roles became three | `getSuperAdminSession`, `getFinanceSession`, `getCampaignRunnerSession`, `getSuperAdminEmails`, `getEnquiryRecipientEmails` |
| Landing-themed shell for the panels | components/shared/DashboardShell.tsx (still on disk until the last page stops importing it) | New panel shell | components/panel/PanelShell.tsx |
| PageSkeleton stylesheet | components/shared/PageSkeleton.module.css | shadcn Skeleton | components/ui/skeleton.tsx |
| Admin Home (dashboard) page | app/admin/(portal)/dashboard/page.tsx (now a redirect to To-do) | "No Admin Home. To-do is Admin's first screen." | app/admin/(portal)/inbox/page.tsx, components/admin/TodoView.tsx |
| Old inbox list with tabs and 21 visible kinds | components/admin/InboxList.tsx | To-do has three groups, no tabs or filters | components/admin/TodoView.tsx, lib/todo.ts |
| Home stylesheet | components/admin/Home.module.css | Only the removed Home page used it | None |
| Campaign "Run by" dropdown and old campaign budget field | components/admin/campaigns/CampaignForm.tsx, lib/schemas/campaign.ts | The creator owns a campaign automatically; the old budget field is removed (prompt, to confirm 5) | Ownership transfer (app/actions/transfers.ts); money lines on briefs (migration 0066) |
| Brand brief edit page | app/brand/(portal)/briefs/[id]/edit/page.tsx | Brands do not write or edit briefs; BCN does | "Request a campaign" box (app/brand/(portal)/request/page.tsx, app/actions/brand-request.ts) |
| Brand brief form wrapper | components/brand/CreateBriefPanel.tsx | Same | Same |
| Brand title and message editor | `BriefEditForm` in components/brand/BrandBriefParts.tsx and its use in BrandBriefView.tsx | Same | None |
| Per-brief "Run by" dropdown | components/admin/BriefOwnerSelect.tsx, its use in components/admin/campaigns/BriefSlots.tsx | A campaign has one owner who changes only by an accepted transfer or a Super Admin reassignment | app/actions/transfers.ts |
| Legacy dashboard shell | components/shared/DashboardShell.tsx and DashboardShell.module.css (no importers left) | Replaced by PanelShell | components/panel/PanelShell.tsx |
| lucide-react | package.json, 44 imports | Icons are Radix Icons only | components/ui/icons.tsx for panels; components/shared/glyphs.tsx for the public pages and the form controls they use (same drawings as before, so the landing pages do not change) |

Left in place on purpose, with the reason:

- app/admin/(portal)/finance/page.tsx, app/admin/action-required/page.tsx and the dashboard page are redirects that keep saved links working.
- Admin /admin/briefs, /admin/briefs/requests and /admin/briefs/new still serve the brief request and brief creation work that has no replacement screen yet.

## 2026-12-10, finishing the build

| Removed | Why | Replaced by |
|---|---|---|
| `sendBriefApprovalRequest` and the "Send to brand for approval" box on a creator's Script step | Scripts are written in one place and the brief's switch decides whether the brand approves them | `brief_plan.approve_scripts`, `answerScript` |
| `updateBriefAsBrand`, `submitBriefAsBrand`, `saveBrandBrief`, `deleteBrandDraft`, `uploadBriefReference`, `removeBriefReference` (app/actions/brand-portal.ts) | Brands no longer write briefs; these refused on the server already | "Request a campaign" |
| Brand mode of `components/brand/CreateBriefForm.tsx` and the `BrandBriefDraft` type | Same | The form is BCN's "New brief" only |
| `returnBriefToBrand`, "Send back to brand" button, `briefReturnedEmail` | A brand cannot edit a returned brief, so it was a dead end | Reply on the brief's Messages |
| `brandBriefSubmittedEmail`, `briefRequestUpdate` | Only the removed brand actions sent them | Enquiry emails |
| `setBriefOwner` | One owner per campaign; nothing called it | Hand over and Reassign on the campaign |
| `BriefApplicants` table (components/admin/campaigns/BriefOffers.tsx) | Applicants are compared side by side | components/admin/campaigns/Applicants.tsx |
| The old brand approval cards (`ApprovalCard`) | One sheet per brief, scripts alongside | components/brand/BrandApprovals.tsx |
| To-do item "Pay <creator>" raised when a creator was marked complete | There is nothing to pay until they invoice | Invoice items in To-do and Payments |
| `components/admin/AdminSearch.tsx` (second search box in the sidebar) | It shared Ctrl+K with the command menu, so one keypress opened two boxes | The command menu now finds records and pages |

## 2026-12-10, documents

Asked for by the owner: remove what is resolved, keep wireframes and prototypes.

| Removed | Why | Replaced by |
|---|---|---|
| The audit (`docs/audit/`: reports, Word files, diagrams, working notes, progress and finish plan) | Findings are fixed or listed as open | `BUILD_REPORT.md`. The wireframe page moved to `docs/wireframes/` |
| `docs/flows/`, `docs/architecture/README.md`, `docs/security/`, `docs/product/README.md` | Proposals the build replaced, and empty placeholders | `BCN_PROTOTYPE_PROMPT.md`, `lib/permissions.ts`, `lib/domain/` |
| Old rule files and reports (`docs/_legacy/*.md`, `docs/_legacy/archive/`) | Superseded | `CLAUDE.md`, `DESIGN_GUIDE.md` |
| One-off audit scripts beside the database tests | Used once | `scripts/db-rules/` keeps the tests |

Moved: `GO_LIVE.md` and `INSTAGRAM_SETUP.md` to `docs/`, the PRD and workflow to `docs/product/`.
