# BCN: look and feel pass on the three prototypes

## Your task
Restyle the Admin, Creator and Brand prototypes in `docs/prototypes/`. This changes look, feel, motion and component choice only. Do not change flows, roles, copy logic or features. `BCN_PROTOTYPE_PROMPT.md` stays the source of truth for those. Do not change app code, the database or environment variables.

If something here is unclear or conflicts with the flows, ask. Do not decide it yourself.

## Inputs
- **Cal design file:** `docs/design/CAL_DESIGN.md` (the design.md for cal). Read it fully. Take everything from it except the accent colour: type, neutral palette, spacing, radii, shadows, borders, component feel.
- **Accent colour:** the BCN logo colour, `#______` (to be filled in before running). If this is still blank, stop and ask.
- If the Cal file is missing, stop and ask. Do not guess its contents.

## Colour
- **One accent only**, the logo colour. Everything else is neutral and comes from the Cal file.
- Use the accent for primary buttons, active navigation, focus rings and key links. Not for decoration, and not for large surfaces.
- Status colours (late, error, success) are the only other colours, kept muted and used only for meaning.
- Light and dark themes both fully designed, toggle visible in every panel, choice remembered, no flash of the wrong theme on load. Contrast must pass AA in both themes.
- All colours, spacing, radii, shadows and durations live as design tokens in one place.

## Components
- Use **shadcn/ui heavily**: buttons, inputs, forms, dialogs, sheets (side panels), tabs, tables, dropdowns, command menu, toasts, tooltips, skeletons, badges, date pickers. Do not hand-build what shadcn provides.
- Admin tables use shadcn data table patterns: sticky header, sortable columns, filters, row side panel.
- Icons: one library only (lucide), used sparingly.
- Keep each component in its shadcn form so it can be dropped into the app unchanged.

## Spacing and layout
- One spacing scale taken from the Cal file, used everywhere. No one-off values.
- Generous whitespace, one clear primary action per screen, consistent page width and header.
- Admin and Brand desktop first, Creator mobile first. All three fully responsive.

## Navigation
- Very clean: a short left sidebar on desktop (collapsible), a bottom bar on mobile for Creator.
- Maximum 6 top-level items per role, only the ones that role may see.
- Always show where you are, with a breadcrumb inside a campaign.
- Command menu (Ctrl or Cmd K) for search and jumping, admin only.
- Detail views open in a side sheet so the user keeps their place in the list.

## Motion
No compromise on smoothness.
- Animate only `transform` and `opacity`. Never animate layout properties.
- Consistent durations and easing from tokens. Quick for feedback, slightly longer for panels and page changes.
- Page and route transitions, sheet and dialog enter and exit, list items entering and leaving, tab indicator sliding, number and progress changes, skeleton to content.
- Hover and press feedback on every interactive element.
- Respect `prefers-reduced-motion` with a calm fallback.
- Target a constant 60 fps on a mid-range phone. If an animation cannot hit that, simplify it and tell me.
- Tell me which animation library each effect needs. Prefer CSS and the Motion library. Use GSAP only where nothing else works, and say where.

## Speed
Design for a fast frontend from the start.
- Skeleton screens instead of spinners, optimistic updates for small actions (comment, approve, mark done).
- Lists are paginated or virtualised, never rendered in full.
- Images and video thumbnails sized and lazy-loaded. No layout shift.
- Note which screens need prefetching on hover or viewport.
- Flag anything in the prototypes that would be slow to build as designed.

## Deliver
1. The three prototypes restyled, both themes, with motion working.
2. A short design-system page: tokens, the shadcn components used, motion rules.
3. A list of every deviation from the Cal file, and every place a shadcn component could not do the job.
4. A list of technical consequences for the real build (see below).

## Technical consequences to report, not decide
shadcn/ui is built on Tailwind and Radix. The current app uses CSS Modules with tokens in one CSS file. Tell me what adopting shadcn means for the existing code: what would be replaced, what could coexist, and the safest order to migrate. Do not start migrating.

Then stop. Do not start building until I approve.
