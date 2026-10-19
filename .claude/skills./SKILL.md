---
name: "lofi-wireframes"
description: "Create brand-neutral, hand-drawn style low-fi wireframes (HTML page) for product screens grouped by user type, with notes and open decisions, before any visual design exists."
---

# Low-fi wireframes

Use when the user wants to plan screens/flows for a product (web app, admin panel, landing page) before branding, colours or a UI library are decided. The output is ONE self-contained HTML page published as an artifact. It looks like a hand-drawn whiteboard/college-project wireframe: grey boxes, handwritten notes, no brand.

## Before drawing
1. Read the product's spec if one exists (PRD/BRD, existing routes, DB tables). Every screen must trace to a real requirement or user job. Cite the spec section in the lede or notes (e.g. "PRD §8").
2. List the user types (e.g. Public, Customer/Brand, Internal admin). Each becomes one swimlane.
3. For each lane, list the screens and the ONE job of each screen. Cut anything without a job.
4. Do not decide open product questions silently. Draw your best guess and mark the choice as an orange "decision needed" note.

## Visual rules (keep the brand out)
- Neutral palette only: paper background, dark ink lines, one pale fill for placeholders, one pale tint for screen header bars.
- Two annotation colours with fixed meaning: blue = how it works / explanation, orange = decision needed. Add green/red only as status dots (connected / broken), never as decoration.
- Fonts from Google Fonts: Architects Daughter for UI text, Caveat for annotations. Always give cursive fallbacks.
- Sketchy borders via uneven border-radius, e.g. `14px 6px 16px 5px/6px 15px 5px 14px`, 2 to 2.5px solid lines.
- Logos, images, charts and icons are dashed grey placeholder boxes labelled with what goes there ("logo", "QR to chat", "chart: revenue by day"). Never draw a real logo or pick brand colours.
- Light and dark theme via tokens on :root plus the two dark blocks, like any artifact.

## Page structure
1. Title + one-paragraph lede: what this covers, that it is structure only, which spec it is based on.
2. Legend: screen, placeholder, blue note, orange decision.
3. One section per lane: big handwritten lane title, one-line purpose, then a responsive grid (`repeat(auto-fill, minmax(min(100%,430px),1fr))`).
4. Each screen card: a caption strip (`ID · Screen name` left, URL/route right), a header bar mimicking the app's nav (current tab bold/underlined), then the body built from simple parts: input boxes with labels, buttons, small tables, KPI tiles, chat bubbles, step indicators, tabs.
5. Next to screens, a column of annotations: short handwritten notes starting with ↳. Blue notes explain behaviour, data source, which table/field it maps to. Orange notes ask a question.
6. End with a dashed orange box "Decisions before we build" listing every orange question as a numbered list.

## Content rules
- Use realistic example content from the user's actual data where available (real product names, real figures) and note where the examples come from. Never lorem ipsum.
- Screen IDs per lane (P1, P2 / B1, B2 / C1…) so the user can refer to them in feedback.
- Keep it low-fi: no shadows, gradients, hover effects or animation. Tables max ~4 rows.
- Copy is written from the user's side ("Team & notifications", not "recipient config").
- Must work at phone width: wrap grids, tables in overflow-x containers.

## After publishing
One sentence on what the page covers, then ask the user to answer the decisions list (by number) and point at screens by ID for changes. Iterate by editing the same file and republishing to the same URL.