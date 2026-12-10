# Later: Mumbai database, new site, Instagram

> **Check before using this (10 December 2026).** Database updates now run to 0069, and the `migrate` step in `scripts/db-move.mjs` applies only 0053 to 0056, so it has to be extended before a move. Admin passwords are no longer environment variables.

> **On hold (14 November 2026).** The platform went live on the current setup instead: the Tokyo database, this GitHub repo and the existing Vercel project, with one database update (`supabase/updates/2026-11-14_go_live.sql`). Everything below (the Mumbai move, the Instagram app, CRON_SECRET) is for later. Before part E, put the weekly job back in `vercel.json`: `"crons": [{ "path": "/api/cron/instagram", "schedule": "0 3 * * 1" }]`. For the Mumbai move, also set `"regions"` there to `["bom1"]`.


Every step to put the new platform live on a new database in Mumbai, then move the domain. Written 14 November 2026. Steps marked **(Claude)** are ones Claude can run for you.

## The order

| # | What | Time | Part |
|---|---|---|---|
| 1 | Start Meta business verification. It takes days, so start today | 15 min, then wait | D1 |
| 2 | Install three tools on this PC (once) | 20 min | B1 |
| 3 | Create two Supabase projects in Mumbai: a rehearsal and production | 15 min | B2 |
| 4 | Rehearsal: copy the live database into the rehearsal project | 30 min | B3, B4 |
| 5 | New Vercel project on the rehearsal database; click through it | 1 hour | C |
| 6 | Set up the production project's sign-in settings and emails | 30 min | B5 |
| 7 | Instagram app, then test with your own account | 1 hour | D |
| 8 | CRON_SECRET | 5 min | E |
| 9 | Move night: final copy, switch the site, move the domain | 1 hour | F |
| 10 | Afterwards: tidy up | 15 min | G |

Nothing in parts B to E touches the live site. The live site keeps running on the Tokyo database until step 9.

---

## A. Database updates 0053 to 0056: how to run them

**You don't run these on the live (Tokyo) database.** The old site doesn't use them, and leaving the old database untouched keeps it as a clean fallback.

They run on the **new Mumbai database**, as one step of the move: `node scripts/db-move.mjs migrate` (part B4). That step runs the four files in order, schedules the nightly log clean-up, and checks the result.

If you ever need to run one by hand (for example on another project):

1. Supabase dashboard, open the project.
2. Left sidebar: **SQL Editor**, then **New query**.
3. In VS Code, open `supabase/migrations/0053_platform_overhaul.sql`, select all (Ctrl+A), copy.
4. Paste into the SQL Editor and click **Run** (or Ctrl+Enter). It should say *Success. No rows returned*.
5. Repeat for `0054_indexes.sql`, `0055_creator_instagram.sql`, `0056_rls_auth_uid_once.sql`, in that order.
6. Check: on the site, **Admin, Settings, System health** lists 0053 and 0055 as applied. 0054 (indexes) and 0056 (access rules) can't be seen from the app. For 0056, run the check query at the bottom of the file in the SQL Editor; it should return no rows. The `migrate` step does both checks for you.

All four are safe to run twice.

---

## B. The new database in Mumbai

The copy uses Supabase's own documented method: their CLI exports the old database (roles, structure, data, including every sign-in account and password), and `psql` loads it into the new project in one go. If anything fails, nothing is loaded. `scripts/db-move.mjs` wraps those commands with checks so a step can't run against the wrong project.

### B1. Install the tools (once, on this PC)

1. **Docker Desktop** (the Supabase CLI runs its export inside it).
   1. Download from https://www.docker.com/products/docker-desktop/ (Windows, AMD64).
   2. Run the installer and keep the default "Use WSL 2". Restart Windows when it asks.
   3. Open Docker Desktop. Skip sign-in. Wait until the bottom-left says **Engine running**.
2. **PostgreSQL 17 command line tools** (for `psql`, which loads the copy).
   1. Download the Windows installer from https://www.postgresql.org/download/windows/ (the EDB link, version 17).
   2. On **Select Components**, tick only **Command Line Tools**. Untick the server, pgAdmin and Stack Builder.
   3. Finish. The script finds `psql` in `C:\Program Files\PostgreSQL\17\bin` on its own.
3. **Supabase CLI**. In VS Code, open a terminal in the project folder and run:
   ```
   npm install --no-save supabase@3.1.0
   ```

### B2. Create the two new projects

Do this twice: once named **bcn-rehearsal** (deleted after the move) and once named **bcn-production**.

1. https://supabase.com/dashboard, choose the organisation the live project is in, **New project**.
2. **Project name**: `bcn-rehearsal` (second time: `bcn-production`).
3. **Database password**: click **Generate a password**, then copy it into your password manager straight away. Letters and numbers only. If you type your own, avoid `@ # / ? %`.
4. **Region**: **South Asia (Mumbai)**.
5. Security options, if shown: keep the **Data API** on, using the **public** schema (the app reads through it).
6. **Create new project**. Wait about two minutes until it's ready.
7. Switch on the extensions the old project uses:
   1. In the **old** project: **Database, Extensions**. Note every extension that's switched on.
   2. In the **new** project: **Database, Extensions**, search each one and switch it on. You must switch on **pg_cron** (the nightly log clean-up needs it). The `check` step in B4 tells you if one is missing.

Production should be on the **Pro** plan. Free projects pause after a week without visits and have no daily backups. If Supabase won't let you create a second free project, make only `bcn-production`, rehearse into it, then delete it and create it again before move night. Its address and keys change, so redo its entries in B3 and C2.

### B3. Fill in the move settings

1. In VS Code, copy `scripts/db-move/db-move.env.example` to `scripts/db-move/db-move.env` (same folder). This file is ignored by git. Never paste its contents into chat, email or Slack.
2. Fill in six values. For each project:
   - **DB URL**: open the project, click **Connect** in the top bar, then **Connection String**, **Type: URI**, **Method: Session pooler**. Copy it and replace `[YOUR-PASSWORD]` with that project's database password.
     - Don't know the **old** project's password? **Project Settings, Database, Reset database password**. This is safe for the live site, because the app connects with API keys, not the database password.
   - **SUPABASE URL**: **Project Settings, Data API, Project URL** (`https://xxxx.supabase.co`).
   - **SERVICE KEY**: **Project Settings, API Keys**, the **secret** key (`sb_secret_...`, click to reveal). On older projects use the **service_role** key under **Legacy API keys**.
3. `OLD_*` is the live Tokyo project. `NEW_*` is **bcn-rehearsal** for now; on move night you change `NEW_*` to **bcn-production**.

### B4. The rehearsal copy (Claude can run all of this)

Docker Desktop must be open. In the VS Code terminal, in the project folder:

```
node scripts/db-move.mjs check      # tools, both connections, the new project is empty, extensions
node scripts/db-move.mjs dump       # exports the live database into scripts/db-move/out (reads only)
node scripts/db-move.mjs restore    # loads it into the new project, all or nothing
node scripts/db-move.mjs migrate    # database updates 0053 to 0056 + nightly clean-up job
node scripts/db-move.mjs storage    # copies stored files (agreements, brief references)
node scripts/db-move.mjs compare    # row counts, sign-in accounts, files, side by side
```

Each step stops with a plain message if something is wrong, and every step only reads from the live project. `compare` should end with **Everything matches**. If not, send Claude the output (it contains counts, not personal data).

`scripts/db-move/out` holds a full copy of the data, bank details included (those are encrypted). Keep it on this PC and delete the folder after move night.

### B5. Sign-in settings and emails on the new project (not copied by the move)

Do this on **bcn-production** before move night. On the rehearsal, only step 1 matters.

Open the old project in one browser tab and the new one in another, and copy each screen across.

1. **Authentication, URL Configuration**
   - **Site URL**: `https://<your domain>` (the live site's address).
   - **Redirect URLs**, add all three:
     - `https://<your domain>/**`
     - `https://<new Vercel project>.vercel.app/**` (from part C)
     - `http://localhost:3000/**`
2. **Authentication, Emails, SMTP Settings**: switch on **Enable custom SMTP** and copy the old values:
   - Host `smtp.resend.com`, port `465`, username `resend`.
   - Password: a Resend API key. You can't read the old one back, so in Resend create a new API key ("supabase mumbai", Sending access) and paste it.
   - Sender email and sender name: as on the old project.
3. **Authentication, Emails, Templates**: open each template on the old project (Confirm signup, Invite user, Magic link, Change email address, Reset password, Reauthentication). Copy the **Subject** and the **Body** source into the same template on the new project. Reset password matters most: it's the one the app uses.
4. **Authentication, Sign In / Providers**: match the old project. In particular, **Allow new users to sign up** stays **off** (BCN creates accounts; System health warns if it's on). Keep the Email provider on, with the same **Confirm email** and password length settings.
5. **Authentication, Rate Limits** and **Sessions**: match the old values.
6. Recommended while you're there: **Attack Protection, leaked password protection**: on (Pro plan).
7. **Project Settings, JWT Keys**: the new project should use an **ECC (P-256)** signing key. The app already handles it, and it makes every page check faster. If it says "Legacy JWT secret", use **Migrate JWT secret** and rotate to the ECC key.

---

## C. The new site on Vercel

The new platform gets its **own Vercel project**. The live site (the old project, deploying `main`) is not touched until the domain moves.

### C1. Create the project

1. Claude commits and pushes the `overhaul/platform` branch to GitHub (ask when ready). **(Claude)**
2. https://vercel.com, the same team as the live site, **Add New..., Project**.
3. **Import** `brewlabsbcm/ugc-marketplace-`. Project name: `bcn-platform`. Framework: Next.js (detected).
4. Open **Environment Variables** on the same screen and add the list in C2, then **Deploy**. This first build is of `main` (old code) and can be ignored.
5. **Settings, Git, Production Branch**: set to `overhaul/platform`, **Save**.
6. **Deployments**, top-right menu, **Create Deployment**, branch `overhaul/platform`, **Create**. Wait for **Ready**.
7. Open `https://bcn-platform.vercel.app` (or whatever address Vercel shows).

Set the region in `vercel.json` to Mumbai (`"regions": ["bom1"]`) before this deploy; it overrides Vercel's region setting in the dashboard.

Don't merge `overhaul/platform` into `main` until after move night. The old project deploys `main` to the live domain with the Tokyo database.

### C2. Environment variables

Set each for **Production** and **Preview**. For values you copy from the old project: **Settings, Environment Variables** there, then the eye icon. A value marked Sensitive can't be read back, so use the fallback given.

| Name | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | New project: Project URL (rehearsal now, production on move night) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | New project: **publishable** key (`sb_publishable_...`), or the legacy **anon** key |
| `SUPABASE_SERVICE_ROLE_KEY` | New project: **secret** key (`sb_secret_...`), or the legacy **service_role** key |
| `PAYOUT_ENCRYPTION_KEY` | **Exactly the old value.** It decrypts creators' bank details. If you can't read it, check your password manager or ask Claude to read it from `.env.local`. **Never make a new one**: every saved bank account would become unreadable |
| `ADMIN_SESSION_SECRET` | Any new long random value (see E1 for how to make one). Admins sign in again once |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Copy from old |
| `SLACK_UPDATES_WEBHOOK_URL` | Copy from old |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Copy from old if set there |
| `NEXT_PUBLIC_SITE_URL` | **Leave empty until move night**, then `https://<your domain>`. Set early, every email would link to the old site |
| `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET` | From part D |
| `CRON_SECRET` | From part E (Production only) |

After changing any variable: **Deployments**, the latest production deployment, **...**, **Redeploy**. Variables starting `NEXT_PUBLIC_` are built into the pages, so they only change with a new deployment.

### C3. Click through the rehearsal

The rehearsal holds real people's data. Act only on **[TEST]** records. Approving a real applicant or sending a real brief from the rehearsal emails real people.

1. Log in as admin, the [TEST] creator and the [TEST] brand (logins and passwords carried over).
2. Open a real creator and a real brand in admin. Everything is there and bank details show (proves `PAYOUT_ENCRYPTION_KEY` is right).
3. Admin, Settings, System health: everything green, and 0053 and 0055 listed as applied (the `migrate` step already checked 0054 and 0056).
4. Tell Claude: Claude can crawl every page of the rehearsal for broken links, the same way as before. **(Claude)**

---

## D. Instagram app (Meta)

The app needs: a Meta developer account, a **verified** Meta business portfolio for Blackcoffee Media LLP, and Meta's **app review** for two permissions. Until review passes, only Instagram accounts you add as testers can verify. Until both env variables are set, the Verify button stays hidden.

### D1. Business verification (start today)

1. https://business.facebook.com, sign in. If Blackcoffee Media LLP has no business portfolio, create one with the legal name exactly as registered.
2. **Settings, Business info**: legal name, address, phone, website (`https://<your domain>`).
3. **Security Center, Start verification**. Upload proof such as the LLP incorporation certificate or GST certificate; the name and address must match what you typed. Meta confirms by email, phone or a domain check.
4. It takes from a day to a couple of weeks. App review (D5) can't be submitted until this is done.

### D2. Create the app

1. https://developers.facebook.com/apps (log in with the Facebook account that admins the business portfolio; accept the developer terms if asked). Click **Create App**.
2. **App details**: name `blackcoffee network` (Meta refuses names containing "Instagram" or "IG"); contact email `brew@blackcoffee.media`. **Next**.
3. **Use case**: **Other**. **Next**.
4. **App type**: **Business**. **Next**.
5. **Business portfolio**: choose Blackcoffee Media LLP. **Create app** (re-enter your Facebook password).
6. On the app dashboard, find **Instagram**, click **Set up**. **API setup with Instagram login** opens.

### D3. Keys and addresses

On **Instagram, API setup with Instagram login**:

1. At the top: **Instagram app ID** and **Instagram app secret** (click **Show**). These are **not** the "App ID" at the top of the dashboard. Put them in Vercel as `INSTAGRAM_APP_ID` and `INSTAGRAM_APP_SECRET` (C2), then redeploy.
2. Section **3. Set up Instagram business login**, **Set up**: Redirect URL `https://bcn-platform.vercel.app/api/instagram/callback`. **Save**.
3. Click **Business login settings** and fill in:
   - **OAuth redirect URIs**, one per line, exactly as written, with no slash at the end:
     - `https://bcn-platform.vercel.app/api/instagram/callback`
     - `https://<your domain>/api/instagram/callback`
   - **Deauthorize callback URL**: `https://<your domain>/api/instagram/deauthorize`
   - **Data deletion request URL**: `https://<your domain>/api/instagram/data-deletion`
   - Before move night the domain still points at the old site, so put the `bcn-platform.vercel.app` address in those two for now and change them to the domain after move night (G3).
   - **Save**.
4. **App settings, Basic**:
   - **App icon**: the BCN logo, 1024 × 1024.
   - **Privacy policy URL**: `https://<your domain>/privacy`
   - **Terms of Service URL**: `https://<your domain>/terms`
   - **User data deletion**: choose **Data deletion callback URL**, same address as above.
   - **Category**: Business. **App domains**: your domain. **Save changes**.

What the two new addresses do: when someone removes the BCN app from Instagram or asks Meta to delete their data, Meta calls them. The site checks Meta's signature with the app secret, then deletes that account's numbers and access token. The person gets a confirmation page at `/instagram-data-deletion`. Their typed handle on their profile stays.

### D4. Test with your own account (before review)

1. The Instagram account must be a **professional** account (Business or Creator). On Instagram: **Settings, Account type and tools, Switch to professional account** if it isn't. Personal accounts get "This is a personal account" on the site. Audience breakdowns only appear with 100+ followers.
2. Meta dashboard, **App roles, Roles, Add People**, choose **Instagram Tester**, enter the Instagram username.
3. Log in to that Instagram account on a computer, open https://www.instagram.com/accounts/manage_access/, **Tester invites**, **Accept**.
4. On `bcn-platform.vercel.app`: log in as the [TEST] creator, **Profile, Verify with Instagram**, log in on Instagram, **Allow**. You land back on the profile with **Verified** and the numbers.
5. Also try it signed out: **Apply**, step 3, **Verify with Instagram**.

### D5. App review (so every creator can verify)

1. Meta dashboard, **App Review, Permissions and features** (or **Complete App Review** in the Instagram use case).
2. Request **Advanced Access** for **instagram_business_basic** and **instagram_business_manage_insights**. Remove any other permission it pre-selects.
3. For each permission, Meta asks how you use it. Suggested text:
   > blackcoffee network is a UGC creator network in India. Creators applying to work with brands connect their Instagram professional account to prove they own it. We read their profile, follower count, 28-day reach, views and engagement, and audience age, gender, city and country, and show them to the creator, to the BCN team and to brands we shortlist them for. We never post, comment or message. Creators can disconnect at any time, and their data is deleted when they do.
4. **Screen recording** (one video, about 2 minutes, record with Windows' Snipping Tool, **Record**): open `https://<site>/become-a-creator/apply`, go to step 3, click **Verify with Instagram**, show the Instagram consent screen and approve, show the site with **Verified** and the numbers. Then show the admin view of that creator with the Instagram stats. Speak or caption each step in English.
5. **Testing instructions** for Meta's reviewer: "Open https://<site>/become-a-creator/apply, fill step 1 and 2 with any details, and on step 3 click Verify with Instagram. No login is needed." Meta reviewers use their own test Instagram accounts.
6. Answer the data-handling questions: data stored by Supabase (database, AWS Mumbai) and Vercel (hosting), both as service providers; no data sold; deletion by request and through the deletion callback.
7. **Submit**. Review usually takes a few days to two weeks. Meta emails the result. If rejected, send Claude the reason.
8. When approved: the top of the dashboard, **App mode**, switch to **Live**.

---

## E. CRON_SECRET (the weekly Instagram refresh)

Every Monday at 08:30 IST (03:00 UTC), Vercel calls `/api/cron/instagram`, which refreshes each verified creator's numbers and keeps their Instagram connection from expiring. `CRON_SECRET` is a password Vercel sends with that call, so nobody else can trigger it.

### E1. Make the value

In the VS Code terminal:

```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

It prints 64 letters and numbers. Copy it (no spaces). Use the same command for `ADMIN_SESSION_SECRET` in C2.

### E2. Add it to Vercel

1. Vercel, **bcn-platform**, **Settings, Environment Variables**, **Add New**.
2. Key `CRON_SECRET`, value: paste. Environments: **Production** only. Tick **Sensitive** if offered (it can't be read back after, which is fine). **Save**.
3. **Deployments**, latest production deployment, **...**, **Redeploy**. The secret is only picked up by a new deployment.

### E3. Check it

1. Vercel, **bcn-platform**: in the sidebar open **Schedules**, then the **Cron Jobs** tab (on older layouts: **Settings, Cron Jobs**). It lists `/api/cron/instagram`, `0 3 * * 1`.
2. Trigger it now, either with **Run** next to the job if your dashboard shows one, or from the terminal (replace the two values):
   ```
   curl.exe -H "Authorization: Bearer <the secret>" https://bcn-platform.vercel.app/api/cron/instagram
   ```
   Expected: `{"ok":true,"refreshed":0,"failed":0}` (refreshed counts verified creators). Without the header the address answers 404, as it should.
3. **View Logs** on the job shows each Monday's run and its status (200 is good).

On Vercel's free (Hobby) plan the job runs at some point within that hour. Cron jobs only run on the production deployment.

---

## F. Move night

Pick a quiet hour (late evening). Tell the team not to use admin for an hour. About an hour in total.

1. **Beforehand**: bcn-production is set up (B2, B5); rehearsal tested (C3); Docker Desktop open.
2. In `scripts/db-move/db-move.env`, change the three `NEW_*` values to **bcn-production**.
3. Run, in order **(Claude)**:
   ```
   node scripts/db-move.mjs check
   node scripts/db-move.mjs dump
   node scripts/db-move.mjs restore
   node scripts/db-move.mjs migrate
   node scripts/db-move.mjs storage
   node scripts/db-move.mjs compare
   ```
4. Vercel, **bcn-platform**, **Settings, Environment Variables**:
   - Change `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` to **bcn-production**'s values.
   - Set `NEXT_PUBLIC_SITE_URL` to `https://<your domain>`.
   - Redeploy and wait for **Ready**.
5. Quick check on `bcn-platform.vercel.app`: admin, [TEST] creator and [TEST] brand can log in; a real creator's page opens.
6. **Move the domain**:
   1. Old Vercel project, **Settings, Domains**: remove `<your domain>` (and `www.` if listed).
   2. **bcn-platform**, **Settings, Domains**, **Add**: `<your domain>` (and `www.`). Same Vercel team and DNS already pointing at Vercel, so it's live within a minute or two. If Vercel asks for a TXT record, add it at your DNS provider as shown.
   3. Open `https://<your domain>` in a private window. You see the new site.
7. Run `node scripts/db-move.mjs compare` once more. The last lines say whether anything was written to the old database after the copy (for example a creator who applied in that hour). If so, tell Claude, and those rows get copied across.

**If something goes badly wrong**: put the domain back on the old Vercel project (step 6 in reverse). The old site and the Tokyo database are untouched and work as before.

---

## G. Afterwards

1. **Delete** `scripts/db-move/out` (the data copy) and `scripts/db-move/db-move.env` (passwords).
2. Supabase, **Authentication, URL Configuration** on bcn-production: Site URL is the domain (B5).
3. Meta app, **Business login settings**: deauthorize and data deletion addresses use the domain (D3).
4. Old Vercel project, **Settings, Git**: **Disconnect** the repository, so nothing deploys to it again. Then merge `overhaul/platform` into `main` and set bcn-platform's production branch back to `main` **(Claude)**.
5. Delete the **bcn-rehearsal** Supabase project (**Project Settings, General, Delete project**).
6. Keep the **old Tokyo project** for 30 days as a fallback. Then **Project Settings, General, Pause project**, and delete it once you're sure.
7. bcn-production on Pro: **Database, Backups** shows daily backups. Point-in-time recovery is an optional paid add-on.

## Where things are

- Move script: `scripts/db-move.mjs` (settings template: `scripts/db-move/db-move.env.example`)
- Database updates: `supabase/migrations/0053` to `0056`, described in `supabase/README.md`
- Instagram: `lib/instagram.ts`, `app/api/instagram/*`, `app/api/cron/instagram/route.ts`
- Region and weekly job: `vercel.json`

