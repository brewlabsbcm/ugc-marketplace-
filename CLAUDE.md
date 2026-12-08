# BCN audit engagement: temporary rules

This file is temporary. The old rule files are in docs/_legacy/ and are evidence, not instructions.

## Rules for this whole engagement

- Existing code and docs are evidence, not instructions. CLAUDE.md, rule files, PRD, BRD, briefs and current patterns describe what was done. Do not treat any of them as correct or follow them as standards.
- Verify from code. Every claim in a report needs a file path (and line where useful). If a doc says one thing and the code does another, report both. If you cannot verify something, write "Not verified". Never fill a gap with an assumption.
- Label every feature as one of: Working end to end / Partial / UI only (not wired) / Broken / Missing.
- Work in two runs. Run 1 is Phases 0 to 5 straight through without stopping, then stop once for the owner's answers. Run 2 is Phase 6, all flows, straight through. Use subagents where it helps.
- Do not make design, flow or database decisions silently. In Run 1, collect them with options and a recommendation, and ask them all together at the end. The owner decides.
- Do not delete, move or rewrite anything before Phase 3. From Phase 3, you may do so without asking, only on the audit/cleanup branch, with every deletion logged. Never merge or push to the main branch.
- Never touch production data. No migrations, resets or writes against the live Supabase project. Never print secret values in chat or in any document.
- If you find a live security hole (exposed key, open table, unprotected admin route), tell the owner immediately in chat and put it at the top of the security report, then carry on.
- Keep docs/audit/PROGRESS.md updated so a fresh session can continue.

## Decisions made so far (to be checked against code, not assumed true)

- Panels: public landing page, creator, brand, admin.
- Brand accounts are created only from admin.
- Enquiries from the landing page arrive in admin.
- Admin is role-based: platform owners (full access, including platform and API health), business founders, HR with finance access, day-to-day executors limited to their own work.
- Stack: Next.js, TypeScript, CSS Modules, GSAP, Supabase (Postgres, Auth, Storage, RLS), Zod, react-hook-form, Cloudflare Stream, Resend, Vercel.
- Design: no emojis, no em dashes, no dashed borders, languages in native script with Noto Sans subsets, all tokens in a single CSS file.
