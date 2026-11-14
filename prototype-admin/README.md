# BCN admin rebuild: prototype

The admin portal rebuilt around brand → campaign → brief → deal (round 3, 14 November 2026). Made-up data; nothing is saved or sent. The creator portal prototype is in `../prototype-creator`.

## Open it

Double-click `index.html`, or serve the folder (`npx serve prototype-admin`) and open the address it prints.

- **Start here** (first tab): your feedback and what changed, the answer on per-creator pricing, negotiation rules, invoices and payments, shadcn, the database change.
- **Pages:** Home, To do, Campaigns, Campaign, Brief and offers, New campaign, Applications, Roster, Creator, Brands and leads, Brand, Payments, Toasts and emails.
- **Variants** (buttons beside Side by side): e.g. Brief and offers has “Answer a counter-offer” and “Add creators”; Payments has “Check and pay” and “Reports”.
- **Mobile / Desktop:** the same page at 390 and 1440 pixels wide.
- **Notes:** every change as Today → New → Why it matters, pinned on the page.
- **Build labels:** EXISTING, NEW CODE, DATABASE (needs the new tables), NEEDS INPUT.
- **Audit, Build plan, Questions:** the last three tabs.

## Files

- `site/assets/bcn.css`, `core.js`: the shared design system and parts (also copied into the creator prototype; keep them in step).
- `site/assets/admin.js`, `admin-data.js`: every admin page, the made-up data.
- `site/assets/site.css`: only for the documents’ fonts and colours.
- `shell/data.js`: the notes for each page. `docs/`: the four documents.
- `before/`: test-run screenshots (not committed; they show a personal email).
