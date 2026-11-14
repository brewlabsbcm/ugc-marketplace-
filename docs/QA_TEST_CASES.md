# Test cases: toasts and error handling

Run with the `[TEST]` logins (`node scripts/test-accounts.mjs create <email>`). Each row is one check: do the step, see the toast. A toast appears top centre, light on the dark theme and dark on the light theme. Success toasts last 4 seconds, warnings 6 and errors 7. Inline errors next to fields still show; the toast is the outcome of the whole action.

How the code does it: every call to a server action in a portal goes through `toast.action()` in `lib/toast.ts`. It shows the action's own message, and turns a dropped connection into "Something went wrong / Nothing was saved" instead of a crash. Unit tests: `lib/toast.test.ts`.

## Everyone

| # | Do this | Expect |
|---|---|---|
| E1 | On any portal form, turn on airplane mode, press Save | Red toast "You are offline · Check your connection and try again." Form keeps what you typed. |
| E2 | Leave a portal tab open 12 hours (or delete the session cookie), then press any Save | Red toast "Your session has ended. Log in again, then try once more. Nothing was changed." |
| E3 | Type in a long form, then try to close the tab | The browser asks before leaving. |

## Creator

| # | Do this | Expect |
|---|---|---|
| C1 | Apply form, step 1, press Next with fields empty | Amber "A few answers need a look", fields marked red, no step change. |
| C2 | Apply form, fill two steps, reload the page | Your answers and step come back, with "We kept your answers from last time · Start again". |
| C3 | Apply form, send with an email already registered | The same "Application sent" screen as a new email (nothing reveals the email is taken). The owner of that inbox gets an "already registered" email. |
| C4 | Apply form, send while offline | Red "You are offline". Your answers are still there; send again works. |
| C5 | Creator agreement, press Agree | Green "Agreement accepted", then the home page. |
| C6 | Profile, change bio, Save changes (save bar) | Green "Profile saved.", save bar disappears. |
| C7 | Profile, remove every category, Save | Amber "Some fields need a look", Categories marked red. |
| C8 | Profile › Bank details, Save | Green "Bank details saved." |
| C9 | Profile › Shipping address, Save | Green "Address saved." |
| C10 | Find work › a brief › Apply | Green "Applied. BCN will let you know if the brand picks you." |
| C11 | My campaigns › Submit a video link | Green confirmation; a bad link shows red "Paste the full link to your video, starting with https://". |
| C12 | My campaigns › Messages with BCN › Send | Green "Sent to BCN." (needs migration 0053; before it, red "Messages aren’t switched on yet"). |
| C13 | Account › change password | Green "Password saved."; reusing the old one shows red "Choose a password you haven’t used here before." |

## Brand

| # | Do this | Expect |
|---|---|---|
| B1 | Sign-up form, submit | Confirmation panel "Thanks, <company>" (no toast: the page itself changes). |
| B2 | New brief, Save draft | Green "Draft saved". |
| B3 | New brief, Send to BCN, confirm | Green "Brief sent to BCN". |
| B4 | New brief, attach a file over the limit, send | Amber "Brief saved, one file didn’t attach" with the reason. |
| B5 | New brief, type a title, reload | The draft comes back. |
| B6 | Edit a brief BCN already accepted (from an old tab) | Red "BCN has already accepted this brief, so it can’t be changed here…" |
| B7 | Approvals › Approve / Ask for changes | Green confirmation; answering one that was already answered shows red "This approval was already answered or withdrawn…" |
| B8 | Brief › Messages › Send to BCN | Green confirmation. |
| B9 | Settings › change password | Green "Password changed." |

## Admin

| # | Do this | Expect |
|---|---|---|
| A1 | Creators › an applicant › Approve | Green "Approved. We emailed <name> a link to set their password." |
| A2 | Creators › Reject | Green "Rejected. Their login is turned off." |
| A3 | Creators › All creators › Login: Not invited yet › Invite N | One toast at the end: green "Invited N creators", or amber "Invited N, M didn’t go" with names. |
| A4 | Brands › Add a brand (invite ticked) | Green "<brand> added. We emailed <email> a link to set their password." |
| A5 | Brand page › Email a password reset link | Green "We emailed <email> a link to set a new password." |
| A6 | Brand page › Turn off brand | Green "Brand saved." Their login stops working. |
| A7 | Brief › Creators › any step button (accept, ship, complete, paid) | Green confirmation per step. |
| A8 | Brief › Messages › With creators › Send | Green "Sent to <name>." |
| A9 | Settings › Lists › Add "Food" twice | First green "Added “Food”.", second red "“Food” is already on this list." |
| A10 | Settings › Lists › hide an item | Green "Hidden from forms. Creators who already chose it keep it." |
| A11 | System health › Test Slack | Green "Test update posted to Slack.", or red explaining the webhook isn’t set. |
| A12 | Any admin action after signing out in another tab | Red "Your admin session has ended…" |

## Errors and pages

| # | Do this | Expect |
|---|---|---|
| P1 | Open `/anything-made-up` | Branded 404 with "Go to the home page" and "Log in". |
| P2 | Open `/admin/creators/not-a-real-id` signed in as admin | 404 inside the admin menu with "Go to the dashboard". |
| P3 | Open `/login` while signed in (any role) | You land on your own home instead. |
| P4 | Open `/brand/home` as a creator | You land on the creator home. |
| P5 | Open `/creator/dashboard` signed out | `/login`, and after logging in you return to the creator dashboard. |
| P6 | Admin › Creators, filter by language, open a creator, press Back | The list comes back with the same filter. |
