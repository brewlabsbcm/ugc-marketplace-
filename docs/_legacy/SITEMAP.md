# Sitemap

Every route in the app, as it is on 16 November 2026. Route constants live in [`lib/routes.ts`](./lib/routes.ts); keep this file in step with it.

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
    ├── /dashboard               Home: offers waiting, what to do next, Get ready
    ├── /opportunities           Find work (open briefs, applied), /[id] one brief
    ├── /briefs                  My work: campaigns, one row each, /[id] one brief's steps
    ├── /offers                  Offers to accept, suggest a fee on, or decline
    ├── /campaigns/[id]          One campaign: stages, each brief, agreement, invoice
    ├── /videos                  My final videos: brand, campaign, brief, link
    ├── /earnings                Pay per campaign
    ├── /invoices                One invoice per campaign, made from their details
    ├── /profile                 Profile (Verify with Instagram), ?tab=bank (bank, tax), ?tab=address
    └── /settings                Password, close account

/brand
├── /signup                      Brand sign-up                      signed out only
├── /create-password             First password                     brand
└── (portal)
    ├── /campaigns               Campaigns, one row each (replaces Home and Briefs)
    ├── /campaigns/[id]          One campaign: its briefs, ?tab=videos
    ├── /videos                  Final videos: campaign, brief, link
    ├── /briefs/[id]             One brief: ?tab=creators|videos (watch and comment)|messages
    ├── /briefs/new              Request a campaign, or ?campaign= to add a brief
    ├── /briefs/[id]/edit        Edit a draft or pending brief
    ├── /approvals               Creators BCN sent for approval
    ├── /settings                Password, emails
    ├── /home, /dashboard        Old addresses, go to /campaigns

/admin
├── /set-password                Staff invite link                  from the link
└── (portal)                     Admin sidebar, or menu on phones
    ├── /dashboard
    ├── /inbox                   Everything waiting on BCN
    ├── /creators                Applications, ?tab=all for everyone (filters in the address)
    ├── /creators/[id]           One creator's profile and history, /edit
    ├── /campaigns               Campaigns (Live), ?tab=requested|completed|all
    ├── /campaigns/new, /[id], /[id]/edit   A campaign: ?tab=creators|videos|payments
    ├── /campaigns/[id]/briefs/[briefId]/creators   A brief's second step: fill its slots
    ├── /videos                  Final videos: brand, campaign, brief, link
    ├── /payments                To pay, ?tab=returned|paid|reports, /export (CSV)
    ├── /brands, /brands/new, /brands/[id]
    ├── /brands/[id]/briefs/[briefId]   A brief: ?tab=creators|activity|messages|brief
    ├── /briefs, /briefs/requests, /briefs/new   Older lists, kept for old links
    ├── /leads                   Enquiries from /brands
    ├── /finance                 Redirects to /payments
    ├── /settings                Account
    ├── /settings/team           Team and roles (owners)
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
