# Sitemap

Every route in the app, as it is on 14 November 2026. Route constants live in [`lib/routes.ts`](./lib/routes.ts); keep this file in step with it.

```
/                                Landing, creator view              public
/brands                          Landing, brand view + contact form public
/for-brands                      Old address, goes to /brands#contact
/become-a-creator                Goes to the application
/become-a-creator/apply          Creator application, five steps    signed out only
/privacy, /terms                 Legal pages                        public

/login                           The one login, every role          signed out only
/forgot-password                 Reset link, creators and brands    signed out only
/reset-password                  Set a new password (from the link) session from the link
/auth/callback                   Email links land here              public
/auth/signout                    Ends a session, back to /login     public
/api/instagram/connect, /callback  Verify with Instagram           apply form or creator
/api/cron/instagram              Weekly refresh of verified numbers Vercel cron (CRON_SECRET)
/api/instagram/deauthorize       Meta: someone removed the app      Meta (signed)
/api/instagram/data-deletion     Meta: delete someone's data        Meta (signed)
/instagram-data-deletion         Status page for those deletions    public

/creator
├── /create-password             First password, from approval      approved creator
├── /agreement                   Creator agreement                  approved creator
├── /waiting                     Application in review              applicant
└── (portal)                     Sidebar or tab bar
    ├── /dashboard               Home: what to do next
    ├── /opportunities           Find work (open briefs, applied)
    ├── /opportunities/[id]      One brief
    ├── /briefs                  Campaigns, one row each
    ├── /briefs/[id]             One campaign: steps, agreement, video, payment, messages
    ├── /earnings                Pay per campaign, invoices to send
    ├── /profile                 Profile (with Verify with Instagram), ?tab=bank, ?tab=address
    └── /settings                Password, close account

/brand
├── /signup                      Brand sign-up                      signed out only
├── /create-password             First password                     brand
└── (portal)
    ├── /home                    What needs you
    ├── /dashboard               Briefs, one row each, ?show=
    ├── /briefs/[id]             One brief: summary, ?tab=creators|videos|messages
    ├── /briefs/new              New brief
    ├── /briefs/[id]/edit        Edit a draft or pending brief
    ├── /approvals               Scripts and videos to sign off
    └── /settings                Password, turn off account

/admin
├── /set-password                Staff invite link                  from the link
└── (portal)                     Admin sidebar, or menu on phones
    ├── /dashboard
    ├── /inbox                   Everything waiting on BCN
    ├── /creators                Applications, ?tab=all for everyone (filters in the address)
    ├── /creators/[id]           One creator's history
    ├── /creators/[id]/edit
    ├── /brands, /brands/new, /brands/[id]
    ├── /brands/[id]/briefs/[briefId]   A brief: ?tab=creators|timeline|messages|brief
    ├── /briefs                  Active briefs, ?tab=
    ├── /briefs/requests         Brand requests
    ├── /briefs/new
    ├── /leads                   Enquiries from /brands
    ├── /finance                 Payments: to pay, paid, by campaign
    ├── /settings                Account and team (team: owners)
    ├── /settings/lists          Categories, styles, languages, equipment
    └── /settings/health         System health (owners)
```

## Who goes where

`middleware.ts` routes by who is signed in. Convenience, not the security boundary.

| You are | On a login, sign-up or apply page | On another portal's page | On your own portal |
|---|---|---|---|
| Signed out | The page | `/login?next=` | `/login?next=` |
| Creator | Your home | Your home | Allowed; the page sends you to the step you owe (password, agreement, waiting) |
| Brand | Your home | Your home | Allowed if the account is active |
| Admin | Admin dashboard | `/login`, then admin | Allowed; owner-only pages 404 for the team role |

## How access is enforced

1. **Row Level Security in Postgres** is the boundary for creators and brands. System health reads every private table as a visitor to prove it's closed.
2. **Server checks**: `requireCreator()`, `requireBrand()` and `requireAdmin()` on every page; every action checks again (`getApprovedCreator()`, `getActiveBrand()`, `getAdminSession()`).
3. **Middleware** sends people to the right place.
