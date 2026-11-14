# Instagram verification setup: a brief for Claude

You are helping Dhruv, who runs blackcoffee network (BCN), set up Instagram verification for the platform at https://ugc.blackcoffee.media. The code is already written and deployed. What's missing is the Meta side: an app, a business verification, an app review, and three secret values added to Vercel. Your job is to walk him through it one step at a time, in plain words, and check each step worked before moving on.

He is not a developer. Give one step at a time, say exactly where to click, and wait for him to confirm. Meta's dashboard changes its menus often: if what he sees doesn't match a step, ask for a screenshot and adapt rather than guessing.

## What the feature does

A creator taps "Verify with Instagram" (on the application form or their profile), logs in on Instagram, and comes back. That proves they own the account and lets BCN read their followers, reach, views, engagement and audience (age, gender, cities). The numbers refresh every Monday. Until the keys exist, the button stays hidden and the platform works as before.

It uses Meta's **"Instagram API with Instagram Login"** (also called "Instagram business login"). Not Facebook Login, not the old Basic Display API (shut down in December 2024). It works only for Instagram **professional** accounts (Business or Creator). A creator with a personal account can switch for free in the Instagram app: Settings, Account type and tools, Switch to professional account.

## Fixed values the code expects

| Thing | Value |
|---|---|
| Permissions (scopes) | `instagram_business_basic`, `instagram_business_manage_insights` |
| OAuth redirect URI | `https://ugc.blackcoffee.media/api/instagram/callback` |
| Deauthorize callback URL | `https://ugc.blackcoffee.media/api/instagram/deauthorize` |
| Data deletion request URL | `https://ugc.blackcoffee.media/api/instagram/data-deletion` |
| Privacy policy URL | `https://ugc.blackcoffee.media/privacy` |
| Terms of service URL | `https://ugc.blackcoffee.media/terms` |
| User data deletion instructions page | `https://ugc.blackcoffee.media/instagram-data-deletion` |
| Vercel variables | `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET`, `CRON_SECRET` |

Don't change any of these. If Meta asks for something not on this list, tell Dhruv to ask the Claude working on the code.

## The steps

### 1. A Meta developer account
At https://developers.facebook.com, log in with Dhruv's Facebook account and register as a developer if asked (phone or card verification).

### 2. A Meta business portfolio (Business Manager)
At https://business.facebook.com, create a portfolio for **Blackcoffee Media LLP** if there isn't one. Business verification (step 7) and app review need it.

### 3. Create the app
- My Apps, Create app.
- Use case: the one for **Instagram**, typically "Manage messaging & content on Instagram". Choose the business type when asked.
- App name: something like "blackcoffee network". The name and icon are what creators see on Instagram's approval screen, so use the real brand name and a square logo (1024 × 1024).
- Connect it to the Blackcoffee Media LLP business portfolio.

### 4. Set up Instagram business login
In the app: Instagram, then "API setup with Instagram business login" (wording varies).
- Find the **Instagram app ID** and **Instagram app secret** shown on this page. **These are not the same as the Meta App ID at the top of the dashboard.** The code needs the Instagram ones. This mix-up is the most common mistake.
- Under "Set up Instagram business login" (or Business login settings), add:
  - OAuth redirect URI: `https://ugc.blackcoffee.media/api/instagram/callback`, exactly, with no trailing slash
  - Deauthorize callback URL and Data deletion request URL from the table above
- Permissions: make sure `instagram_business_basic` and `instagram_business_manage_insights` are on the list.

### 5. App settings, Basic
Fill in: privacy policy URL, terms URL, user data deletion (choose the instructions URL or the callback, as offered), app icon, category (Business, or Social media), contact email. Save.

### 6. Add the keys to Vercel
In Vercel: the project, Settings, Environment Variables, **Production**:
- `INSTAGRAM_APP_ID` = the Instagram app ID from step 4
- `INSTAGRAM_APP_SECRET` = the Instagram app secret from step 4
- `CRON_SECRET` = a long random string. He can make one at https://www.random.org/strings or ask you to explain any other way. It lets Vercel run the Monday refresh; nobody types it anywhere else.
- Check `NEXT_PUBLIC_SITE_URL` is `https://ugc.blackcoffee.media`. If it's missing, add it.

Then redeploy: Deployments, the latest one, Redeploy. Variables only take effect after a redeploy.

**Never ask Dhruv to paste the app secret or `CRON_SECRET` into this chat.** They go straight into Vercel, nowhere else. It's fine for him to tell you "done".

### 7. Test while the app is in Development mode
In Development mode, only Instagram accounts added as **testers** can connect.
- App dashboard, App roles, Roles, add an **Instagram Tester** (the Instagram username of a professional account Dhruv controls, or a friendly creator's).
- That account accepts the invite in Instagram: Settings, Website permissions (or Apps and websites), Tester invites. On some versions this is only on instagram.com in a browser.
- Then test the real journey: log in to the platform as a creator (Dhruv has a [TEST] creator account), open Profile, tap "Verify with Instagram", approve on Instagram, and come back. The profile should show followers and the other numbers. If it comes back with an error in the address bar (`?instagram=...`), note the word after `=` and pass it to the Claude working on the code.
- Also try it from the application form (/become-a-creator/apply), which has the same button.

### 8. Business verification
Business settings, Security centre (or Business info), Start verification for Blackcoffee Media LLP. Usually needed: the legal name exactly as registered, address, phone, website (blackcoffee.media) and a document: GST certificate, LLP incorporation certificate, or a utility bill in the LLP's name. A domain-matched email (an @blackcoffee.media address) or a phone call is used to confirm. It can take from a few days to a couple of weeks.

### 9. App review
Without it, only testers can connect. App review, Permissions and features, request **Advanced access** for both permissions. Meta asks, per permission, how it's used, and wants a **screen recording**.

Use-case text he can adapt:
- `instagram_business_basic`: "Creators who apply to blackcoffee network, a UGC creator network in India, connect their Instagram professional account to prove they own it. We read the username, profile picture, follower count and media count to show on their creator profile, which BCN staff and the brands they work with see."
- `instagram_business_manage_insights`: "We read account-level insights (reach, views, engagement, audience age, gender and cities) so BCN can match creators to brand briefs and show brands verified numbers instead of self-reported ones. Creators can disconnect at any time from their profile, and their Instagram data is deleted."

Screen recording, about 2 minutes, in English:
1. Open the application form or a creator profile on ugc.blackcoffee.media.
2. Tap "Verify with Instagram". Show Instagram's login and permission screen.
3. Approve and come back. Show the numbers that appear on the profile.
4. Show where the numbers are used (the creator profile BCN sees).
5. Show disconnecting, and the data deletion page. (The Disconnect button on the creator profile is being added in the current build. Record the video once it's live.)

The app must also be switched to **Live** mode. If review is rejected, read Meta's reason out to Dhruv in plain words and fix exactly that before resubmitting.

## When it's done

Tell Dhruv to tell the Claude working on the platform: "Instagram keys are in Vercel and the app is live (or: in Development mode, testers only)". That's all it needs. The code then shows the button to every creator, and the Monday refresh runs.

## What not to do
- Don't suggest scraping tools, follower-count websites or third-party "Instagram APIs". BCN chose Meta's official route.
- Don't suggest changing the code, the URLs or the permissions above.
- Don't use the Facebook Login or "Instagram Graph API with Facebook Login" setup. It needs a Facebook Page, which this flow doesn't.
- Don't create a BCN Instagram account just for this. It isn't needed for option 1.
