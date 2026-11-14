# blackcoffee network: platform overhaul prototype

The audit of the live platform, a clickable prototype of the fixes, and the build plan. Nothing here touches the live site.

## Open it

Double-click `index.html`. It runs from the folder in Chrome or Edge, with no server and no internet connection.

## What you are looking at

| Tab | What it is |
|---|---|
| **Design system** | The identity the platform already has, and the parts this overhaul adds. Start here. |
| **Log in … System health** | Ten pages. Each is a real responsive page: Mobile and Desktop are the same code at two widths. |
| **Audit, Build plan, Questions** | What is wrong today, the order to fix it in, and what only BCN can answer. |

On a page tab:

- **Mobile / Desktop** switches the frame.
- **New / Today / Side by side**: the prototype, the platform as it is today, or both.
- **Notes**: every change as Today → New → Why it matters. Tap a note to jump to it; tap a numbered pin to find its note.
- **Build labels**: `EXISTING` (a component already in the code), `NEW CODE`, `SETTING` (Supabase or Vercel), `NEEDS INPUT` (from BCN).

## What is real

- **Today** views are screenshots taken on 13 November 2026: public pages from ugc.blackcoffee.media, portal pages from the same code run locally against the live database with the `[TEST]` accounts. Real people's details in admin screenshots are blurred. The creator and brand screenshots show the test accounts' own email addresses.
- **New** views use the platform's real colours, typefaces and copy rules. Names, numbers and brands in them (Riya Sharma, Northleaf Skincare and so on) are made up.
- The admin health numbers (90 creators without a login, 3 brands without a password, 11 creators to pay) are real counts from the live database on 13 November.

## Before sharing

`before/` holds screenshots of the logged-in portals. Keep the folder out of public places; `.gitignore` in the project root excludes it from git.

## The top three questions

1. Which region is the Supabase database in? (Decides whether the servers move to Mumbai today.)
2. Is `SLACK_UPDATES_WEBHOOK_URL` set in Vercel?
3. When a creator leaves, can they come back on their own, or does BCN reapprove them?
