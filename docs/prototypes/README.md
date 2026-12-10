# BCN prototypes: Admin, Creator, Brand

Three clickable prototypes for Blackcoffee Creator Network, built from `docs/BCN_PROTOTYPE_PROMPT.md`.
Nothing here touches the app code, the database or any environment variable. All names, brands and amounts are invented.
The prototype date is fixed at 17 December 2026 so late and soon states always show.

## Open it

Double click `index.html`. No build step, no server needed. It also works from a web server (`npx serve docs/prototypes`).

- Tabs: Admin, Creator, Brand, Current vs new, Design system, Deviations and build impact, Coverage list, Conflicts and questions. Alt + arrow keys also move between tabs.
- Light and Dark switch in the viewer bar (and a theme button inside every panel). The choice is remembered and applied before the page paints.
- Desktop and Mobile switch the frame size. Admin and Brand open on desktop, Creator on mobile. All three work at both widths.
- "Prototype controls" opens a panel inside the prototype with three parts:
  - switches to make things happen (change role, brand approves, offer expires, video approved, pause, empty states and so on)
  - "About this screen": notes on what the screen does and which rule from the brief it follows
  - "To confirm": the five proposed items. A purple "To confirm" tag also sits on every screen that uses one. Untick the box to hide the tags.
- "Open on its own" opens the prototype alone. Then the controls button sits bottom right.

## What to click

Admin (view as Super Admin, Finance + HR or Executor from the controls)
1. New campaign, one screen with its first brief and the three money lines. Fill slots. Open the campaign.
2. Winter Glow Launch has every state: video to review, product on the way, offer sent, agreement late, applicants to shortlist (one above the maximum), a past creator.
3. Click a creator row. The side panel is the only place a creator's work is managed: offer, agreement, product, script, video, invoice, messages, drop.
4. Campaign actions: transfer ownership, pause, cancel with settlements, close (locked with the reason).
5. Brands > Enquiries > Create brand. Creators > Applications. Payments. Settings (Team and Platform health for Super Admin only).

Creator (mobile first)
1. Offers: accept, ask for a different total once, decline. Use the controls to let an offer expire or answer an ask.
2. Find work: apply at the shown total or ask once. My work: one next step per job, locked steps with reasons, a late job in red.
3. Walk a job end to end: accept the Winter Glow offer, sign, then use the controls "BCN checks agreement", "Product shipped", "Script ready", send a video link, "BCN approves video", add bank details in Profile, send the invoice, "BCN pays".
4. Apply (public form with an email code, demo code 123456), Sign in, Forgot password.

Brand (desktop first)
1. Campaigns with progress, Delivered, Paused. "Request a campaign" is one text box.
2. Approvals: one sheet of creators with no amounts (reject needs a reason), and scripts.
3. Videos with comments to BCN. First access, sign in, forgot password from the controls.

## Files

- `shared/tokens.css`: the only file with raw design values. `shared/base.css` reads them with `var()`.
- `shared/fonts.css` and `shared/fonts/`: Noto Sans and eleven script subsets, self hosted so it works offline. Languages show in their own script.
- `shared/kit.js`: small helpers (routing, panels, toasts, money breakdown, controls).
- `shared/admin-data.js`, `admin.js`, `creator.js`, `brand.js`: sample data, rules and screens.
- `coverage.html`, `conflicts.html`: the two documents. `index.html` and `shell/`: the viewer.

## How this differs from the redesign-prototype skill

The skill is written for a storefront redesign shown against the live site. This is an app, so there is no "Today" view and no screenshots of the current screens (the brief says not to copy them). I kept the parts that fit: Mobile and Desktop frames, a notes panel per screen, labels on anything unconfirmed (the "To confirm" tags), and separate documents for coverage and questions. I did not use the build labels (native, custom, app) because they describe store themes.

## What is real and what is illustrative

Real: the roles table, the money lines, the flow order, locked steps and their reasons, due dates worked back from the final delivery date, the failure cases (offer expiry, back out before and after signing, late product, late creator, two rounds, brand rejects, brand comments after approval, pause, cancel with settlement).
Illustrative: every name, number and link. Emails are not sent. Banks, PAN and codes are made up. Nothing is saved after a reload.

## Known gaps

- One video per creator in the panel even when a brief asks for several (question 13).
- Bulk actions and "upload your own agreement" are not prototyped (question 6).
- The landing page, Privacy, Terms and Instagram data deletion pages are not prototyped. They stay as they are.
- Platform health shows sample results.
- Keyboard and screen reader behaviour was checked only lightly (focus rings, labels, dialog roles). No full accessibility pass.
- Tested in Chrome with scripted click-throughs at 390 and 1440 pixels. Not tested in Safari or Firefox.

## Top questions

See `conflicts.html` for all 16, with options and a recommendation each. The three that change the most: statics (question 1), posting proof (question 2), when ad rights start (question 3).


## Design direction round (2026-12-09)

Restyle only: no flow, role, copy or feature changed. Source: docs/BCN_DESIGN_DIRECTION_PROMPT.md with the Cal file (docs/DESIGN-cal.md) and the BCN logo orange #f2802e as the one accent.

- shared/tokens.css: Cal neutrals, spacing, radii, shadows; light and dark themes; motion tokens. The only file with raw values.
- shared/base.css: shadcn-style components (button, badge, input, tabs, sheet, dialog, dropdown, command menu, tooltip, skeleton, date picker, data table pattern).
- shared/kit.js: theme, icons (lucide paths), motion helpers, tab indicator, sortable and filterable lists, date picker.
- current/: nine screens of the current look rebuilt by hand from the app code (not the running app). compare.html shows them next to the new screens.
- design-system.html and design-report.html: tokens, components, motion rules, deviations from Cal, technical consequences, design guideline files with proposed edits (none made).
- Orange is a fill with dark text. Text and links use a darker tint in light. A script checked 92 screen states in both themes at two widths: no text under AA.
- Fonts: Inter added (shared/fonts), Noto Sans subsets kept for scripts.
