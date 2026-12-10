# Design guide for the three panels

For Admin, Creator and Brand. The landing pages are separate and unchanged. Look and feel come from `docs/prototypes/`, `docs/DESIGN-cal.md` and `docs/BCN_DESIGN_DIRECTION_PROMPT.md`. This file only says where those rules live in code.

## Tokens

- One file: `styles/tokens.css`. Panel tokens are under `[data-panel]`; light is the default, dark is `html[data-theme='dark']`. Nothing in a component hardcodes a colour, a size or a font.
- Names: `--canvas`, `--surface`, `--surface-2`, `--surface-3`, `--ink`, `--ink-2`, `--ink-3`, `--line`, `--line-strong`, `--accent`, `--accent-text`, `--accent-wash`, `--ok`, `--warn`, `--danger`, `--info`, `--lock`, `--confirm` (each status has a `-wash`). Spacing `--s-1` to `--s-8`, type `--fs-xs` to `--fs-2xl`.
- The old `--bcm-*` and `--status-*` names are remapped inside `[data-panel]` so older panel stylesheets take on the new look. New code uses the new names.
- Accent `#f2802e` is a fill and carries dark text (`--on-accent`). Accent text and links are `#a84a07` in light and `#f59a58` in dark.
- `node scripts/check-contrast.cjs` checks the listed pairs for AA in both themes.

## Components

- shadcn/ui in `components/ui/` for every control it has: button, input, textarea, select, checkbox, radio, switch, label, dialog, sheet, tabs, table, badge, dropdown, popover, tooltip, command, skeleton, avatar, alert, form. Do not hand-build one.
- The shell is `components/panel/PanelShell.tsx` (sidebar, mobile sheet menu, role-aware nav), with `CommandMenu` (Ctrl or Cmd K, admin), `ThemeToggle` and `LockedStep` (a step that is not open yet says what unlocks it).
- Toasts: `lib/toast.ts` (sileo).
- Icons: Radix Icons only, through `components/ui/icons.tsx`. Use one only where text or a status dot cannot do the job.

## Rules

- Inter, one token. No serif titles in panels. Languages in their own script (Noto Sans subsets).
- No emojis, no em dashes, no dashed borders.
- Motion: transform and opacity only, `prefers-reduced-motion` respected (`@keyframes panel-enter` and `panel-fade`).
- Loading is a skeleton, lists are paginated (10 per page), nothing shifts layout.
- Copy is short. No explanation where a label will do.
