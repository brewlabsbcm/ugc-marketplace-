# Screens per panel for the wireframe page. Every screen is a real route from
# docs/audit/work/wiring-audit.md section 1. Label: WE / P / UI / B / M.
# body elements (mini language):
#   in:Label=example   btn:A|B   tabs:A|B*|C   tbl:H1|H2/row|row/row
#   kpi:Label=Value|Label=Value   txt:text   ph:what goes here   chk:text
#   steps:1 A|2 B*|3 C   list:a|b|c   pill:text
# notes: ("b", text) blue = how it works; ("o", text) orange = decision needed

PANELS = ["Public", "Creator", "Brand", "Admin"]

PANEL_INFO = {
 "Public": "Anyone without a login: landing page, brand enquiry, creator application, login.",
 "Creator": "Approved creators: find work, offers, agreement, delivery, invoice, profile. Pay and the brand's side are never shown.",
 "Brand": "Brands created by BCN: their campaigns, requests, creator approvals, videos. Never fees, budgets or margin.",
 "Admin": "BCN staff. Two roles today (owner, team). The four roles you decided are not built yet.",
}

NAV = {
 "Public": ["Creators", "Brands", "Log in", "Apply"],
 "Creator": ["Home", "Find work", "Offers", "My work", "Earnings", "Profile"],
 "Brand": ["Campaigns", "Videos", "Approvals", "Settings"],
 "Admin": ["Home", "To do", "Campaigns", "Creators", "Brands", "Payments", "Settings"],
}

S = {}
def screen(panel, sid, name, route, label, body, notes=(), access=""):
    S.setdefault(panel, []).append(dict(id=sid, name=name, route=route, label=label,
                                         body=body, notes=list(notes), access=access))

# ------------------------------------------------------------------ PUBLIC
screen("Public", "P1", "Landing, creator view", "/", "WE",
  ["txt:Paid UGC work, managed for you", "btn:Become a creator|Log in",
   "ph:reel wall, loops", "kpi:Creators=1000+|Brands=38|Paid in=15 days",
   "ph:brand logos (34 files)", "txt:How it works, 3 steps"],
  [("b", "Static page. Reels come from public/media/reels, not from a database."),
   ("o", "The three numbers are typed into the page, and the logo folder holds 34 brands, not 38. Source them from data or remove them? (D11)")])
screen("Public", "P2", "Landing, brand view + enquiry", "/brands", "WE",
  ["txt:Creator content for brands", "list:UGC videos|Statics|Whole campaigns", "ph:brand logos",
   "in:Name=Riya Shah", "in:Brand=ARKS", "in:Work email=riya@brand.com", "in:Budget=Rs 2 lakh",
   "in:Message=Need 10 reels", "btn:Start a campaign"],
  [("b", "Saves a lead, emails the owners, sends the brand a copy. Honeypot plus 5 per 10 minutes per address."),
   ("o", "Add a CAPTCHA (Cloudflare Turnstile)? Today anyone can make BCN email any address, 5 times per 10 minutes. (SV-03)")])
screen("Public", "P3", "Creator application", "/become-a-creator/apply", "WE",
  ["steps:1 About you*|2 Profile|3 Socials|4 Samples|5 Review", "in:Full name=Meera N.", "in:City=Pune",
   "in:Phone=+91 98xxxxxx10", "in:Email", "in:Password", "ph:Connect Instagram (needs Meta approval)", "btn:Back|Continue"],
  [("b", "Creates a login and a creator row (status applied), emails the creator, Slack to the team."),
   ("b", "Form deliberately unchanged on your instruction of 14 Nov."),
   ("o", "Instagram verify is hidden until Meta approves the app. Is approval done? Not verified.")])
screen("Public", "P4", "Log in (all roles)", "/login", "WE",
  ["in:Email", "in:Password", "btn:Log in", "txt:Forgot password?", "txt:Brand? Request access"],
  [("b", "One page for creators, brands and staff. Staff get a second step with an emailed code."),
   ("o", "Keep the 'Request access' link for brands? Your decision says brands come only from admin. (D1)")])
screen("Public", "P5", "Staff code step", "/login (second step)", "WE",
  ["txt:We emailed a 6-digit code", "in:Code=482 913", "btn:Verify"],
  [("b", "12 hour cookie after the code. A reset of a staff password does not end older sessions (SV-06)."),
   ("o", "The code is in the email subject, so it is logged. Move it to the body and skip logging? (SV-02)")],
  access="Staff")
screen("Public", "P6", "Brand sign-up", "/brand/signup", "WE",
  ["in:Brand name", "in:Your name", "in:Email", "in:Phone", "btn:Request access"],
  [("b", "Creates an INACTIVE brand and an auth user. Slack to the team. Brand waits until BCN switches it on."),
   ("o", "Contradicts 'brand accounts are created only from admin'. Remove the page? (D1)")])
screen("Public", "P7", "Forgot and reset password", "/forgot-password, /reset-password", "WE",
  ["in:Email", "btn:Send link", "txt:Then: new password, save"],
  [("b", "Link only goes to approved accounts. Staff use their invite link instead.")])
screen("Public", "P8", "Privacy and terms", "/privacy, /terms", "P",
  ["txt:Long legal text", "txt:Static page, 400+ lines each"],
  [("o", "Text describes features that do not exist and needs a lawyer pass (PLATFORM_REVIEW). Who owns this?")])
screen("Public", "P9", "Instagram data deletion", "/instagram-data-deletion", "WE",
  ["txt:How to remove your Instagram data", "txt:Status of a request"],
  [("b", "Required by Meta. Real deletion exists only for Instagram data, not for the rest of a creator's data (DU-12).")])

# ----------------------------------------------------------------- CREATOR
screen("Creator", "C1", "Application in review", "/creator/waiting", "WE",
  ["txt:Your application is in review", "ph:meme slot", "txt:We write to you when it changes"],
  [("b", "Applied, in review and rejected creators cannot enter the portal. Rejection sends no email (decided)."),
   ("o", "Meme placeholders: keep or drop?")])
screen("Creator", "C2", "Create password, agreement", "/creator/create-password, /creator/agreement", "WE",
  ["in:New password", "in:Repeat", "btn:Save", "chk:I accept the platform agreement", "btn:Continue"],
  [("b", "Both are enforced by requireCreator before any portal page opens.")])
screen("Creator", "C3", "Home", "/creator/dashboard", "WE",
  ["kpi:Offers waiting=2|Work due=1|To invoice=1", "chk:Agreement signed", "chk:Bank and PAN", "chk:Shipping address",
   "chk:Instagram connected", "list:Next step for each campaign"],
  [("b", "'Get ready' checklist. Bank and address are needed before invoicing.")])
screen("Creator", "C4", "Find work", "/creator/opportunities", "WE",
  ["tabs:Open*|Applied", "tbl:Brief|Format|Budget|Closes/Summer reel|Reel|Rs 6,000|12 Dec/Unboxing|Short|Rs 4,500|15 Dec"],
  [("b", "Only open, live briefs in the creator's category. Budget is the creator budget, never the brand price.")])
screen("Creator", "C5", "Brief detail and apply", "/creator/opportunities/[id]", "WE",
  ["txt:Brief text and references", "kpi:Budget=Rs 6,000|Slots left=3", "in:Suggest a fee=Rs 7,500", "in:Reason (10+ characters)",
   "btn:Apply at budget|Suggest a fee"],
  [("b", "A suggested fee needs a reason. Blocked when brief is closed, past deadline or a deal already exists."),
   ("o", "A creator can post a suggested fee on a fixed-fee brief by calling the database directly. Add a DB check. (DB-08)")])
screen("Creator", "C6", "Offers", "/creator/offers", "WE",
  ["pill:Closes in 31 hours", "txt:Summer reel: 2 videos x Rs 6,000", "btn:Accept|Suggest fee|Decline"],
  [("b", "Accept runs one database function (accept_deal). Counter needs a reason."),
   ("o", "Offers expire after 48 hours with no message to anyone. Tell the creator and BCN? (D13)")])
screen("Creator", "C7", "My work", "/creator/briefs", "WE",
  ["tbl:Campaign|Brief|Stage|Next/ARKS Summer|Reel|Agreement|Sign it/ARKS Summer|Static|Video due|Upload"],
  [("b", "Stage is computed from agreement, shipping, script and video state (lib/journeyStage.ts).")])
screen("Creator", "C8", "One brief", "/creator/briefs/[id]", "P",
  ["steps:Agreement*|Script|Shipping|Videos|Invoice", "txt:Download, sign, upload or paste link", "btn:Upload signed copy",
   "in:Video link (Drive or YouTube)", "btn:Send video", "txt:Messages with BCN"],
  [("b", "Videos are pasted links, not uploaded files. After approval the creator can still edit the link."),
   ("o", "Host the files (Supabase Storage or Cloudflare Stream)? Your stack names Stream, the code has none. (D3)")])
screen("Creator", "C9", "Campaign overview", "/creator/campaigns/[id]", "WE",
  ["kpi:Fee total=Rs 12,000|Invoice=Not sent", "list:All briefs of this campaign"],
  [("o", "Overlaps C8 (two pages for one job). Merge? (D12)")])
screen("Creator", "C10", "Approved work", "/creator/videos", "WE",
  ["ph:video grid", "list:Final approved videos"], [])
screen("Creator", "C11", "Earnings", "/creator/earnings", "WE",
  ["kpi:Paid=Rs 18,000|To be paid=Rs 12,000", "tbl:Campaign|Amount|Status/ARKS Summer|Rs 12,000|Invoice due"],
  [("o", "No TDS and no financial-year view. Parked on 30 Nov. Needed for launch? (Q-TDS)")])
screen("Creator", "C12", "Invoices", "/creator/invoices", "WE",
  ["chk:All videos approved", "chk:Agreement signed", "chk:Bank and PAN saved", "ph:invoice preview", "btn:Send invoice"],
  [("b", "Invoice is built by the platform. Send button unlocks only when every check passes (database enforces)."),
   ("b", "After BCN returns it, the creator fixes and resends.")])
screen("Creator", "C13", "Profile", "/creator/profile", "WE",
  ["tabs:Profile*|Bank and tax|Address|Instagram", "in:Bio", "in:Languages", "btn:Save"],
  [("b", "Bank and PAN are saved encrypted, only if PAYOUT_ENCRYPTION_KEY is set in production (not verified) (SV-01)."),
   ("o", "A creator can edit bank details directly in the database without the 'bank changed' flag. Add a DB trigger. (DB-03)")])
screen("Creator", "C14", "Settings", "/creator/settings", "P",
  ["in:New password", "btn:Change password", "btn:Close my account"],
  [("o", "Closing the account has no checks for agreed work, open offers or unpaid invoices, and BCN is not told. Block and notify? (D5)")])

# ------------------------------------------------------------------- BRAND
screen("Brand", "B1", "Create password", "/brand/create-password", "WE",
  ["in:New password", "in:Repeat", "btn:Save"],
  [("o", "The portal does not require this step. A brand can open the link and skip it. (WR-21)")])
screen("Brand", "B2", "Campaigns", "/brand/campaigns", "WE",
  ["tbl:Campaign|Status|Videos/Summer launch|Live|3 of 10 approved/Diwali|Completed|10 of 10", "btn:Request a campaign"],
  [("b", "Never shows fees, budgets or margin. Counts only.")])
screen("Brand", "B3", "Campaign", "/brand/campaigns/[id]", "WE",
  ["tabs:Briefs*|Videos", "tbl:Brief|Status|Creators/Reels|Live|4/Statics|Requested|-", "btn:Add a brief"],
  [])
screen("Brand", "B4", "New brief", "/brand/briefs/new", "WE",
  ["in:Title", "in:What do you need", "in:Deadline", "in:Videos wanted", "chk:We will send a product", "ph:reference files (PDF, images)",
   "btn:Save draft|Send to BCN"],
  [("b", "Sending creates a request. A database trigger creates a 'requested' campaign. BCN accepts, sends back or declines."),
   ("o", "Brand has no field for usage rights, duration or exclusivity. Add them? (D4)")])
screen("Brand", "B5", "Brief page", "/brand/briefs/[id]", "WE",
  ["pill:Approved by BCN", "list:Creators on this brief (no fees)", "ph:videos with comment box", "txt:Thread with BCN", "txt:BCN send-back note"],
  [("b", "Brand sees a video as soon as the creator submits. It can comment, not approve."),
   ("o", "The brand is not told when BCN approves a video or replies to a comment. Add emails? (D6)")])
screen("Brand", "B6", "Edit brief", "/brand/briefs/[id]/edit", "WE",
  ["txt:Same form as B4", "btn:Save|Send again"],
  [("b", "Open only for draft or pending briefs.")])
screen("Brand", "B7", "Approvals", "/brand/approvals", "WE",
  ["ph:creator profile card", "txt:Followers, niche, samples", "btn:Approve|Ask for changes"],
  [("b", "BCN decides per creator whether the brand approves first. A 'no' holds that creator's offers."),
   ("o", "After a yes, BCN still sends the offer by hand. Send automatically? (D16)")])
screen("Brand", "B8", "Videos", "/brand/videos", "WE",
  ["ph:video grid by campaign", "in:Comment", "btn:Send comment"],
  [("b", "Comment goes to BCN by Slack and the timeline. BCN passes it to the creator by hand.")])
screen("Brand", "B9", "Settings", "/brand/settings", "P",
  ["in:New password", "btn:Change password"],
  [("o", "Password is the only setting. Company details, contact edit, email switches (from your prototype) are missing. Build? (D17)")])

# ------------------------------------------------------------------- ADMIN
screen("Admin", "A1", "Home", "/admin/dashboard", "WE",
  ["kpi:Needs you=7|Live campaigns=4|To pay=3", "list:Counts from To do, campaigns and payments"], [], "Owner + Team")
screen("Admin", "A2", "To do", "/admin/inbox", "WE",
  ["tbl:Kind|What|Since/lead|Riya, ARKS|2 h/applicants|Summer reel, 3|5 h/check_signed|Meera N.|1 d/invoice|Aarav K.|1 d"],
  [("b", "21 kinds, all derived live from data (nothing is stored)."),
   ("o", "Not stored means no assignment, no 'done by' and no history. Fine, or add stored tasks? (D18)")], "Owner + Team")
screen("Admin", "A3", "Creators", "/admin/creators", "WE",
  ["tabs:Applications*|All creators", "tbl:Name|City|Followers|Status/Meera N.|Pune|12k|applied/Aarav K.|Delhi|40k|approved", "btn:Approve|In review|Reject"],
  [("b", "Roster paging is done in the browser, not the database (REBUILD_STATUS)."),
   ("o", "Rejecting or closing an approved creator with live deals has no check. Add one? (WR-10)")], "Owner + Team")
screen("Admin", "A4", "Creator profile and edit", "/admin/creators/[id], /edit", "WE",
  ["txt:Profile, socials, samples", "txt:Deal history", "txt:Bank, PAN, GSTIN (owner only)", "btn:Edit|Invite to platform"],
  [("b", "Team does not see bank, PAN or GSTIN. Owners do. Values are decrypted for display.")], "Owner + Team (bank: owner)")
screen("Admin", "A5", "Brands", "/admin/brands, /new, /[id]", "WE",
  ["tbl:Brand|Contact|Status|Campaigns/ARKS|riya@arks.in|active|3", "btn:New brand|Send access link"],
  [("b", "Only place a brand account should be made. Self-signup (P6) also lands here as 'inactive'.")], "Owner + Team")
screen("Admin", "A6", "Leads", "/admin/leads", "P",
  ["tbl:Name|Brand|Budget|Status/Riya|ARKS|Rs 2 lakh|new", "btn:Mark contacted|Close"],
  [("o", "No 'Create brand from this lead' button, so staff retype it. Build it? (D7)"),
   ("o", "Team sees budgets, the code elsewhere treats budgets as owner-only. Who sees budgets? (SV-07)")], "Owner + Team")
screen("Admin", "A7", "Campaigns", "/admin/campaigns", "WE",
  ["tabs:Live*|Requested|Completed|All", "tbl:Campaign|Brand|Progress|Status/Summer|ARKS|3 of 10|live", "btn:New campaign"],
  [], "Owner + Team")
screen("Admin", "A8", "Campaign hub", "/admin/campaigns/[id]", "WE",
  ["btn:Pause|Complete|Cancel|Reopen", "steps:Briefs*|Offers|Invoices|Payments|Videos", "tbl:Brief|Slots|Offers|Applicants/Reels|3 of 4|2|5",
   "txt:Blockers before completion"],
  [("b", "Complete needs an agreed deal and zero blockers (unpaid, unapproved, open offers). Cancel only before anyone agreed. The database enforces both."),
   ("o", "Brand and creators are not told on pause, complete, reopen. Tell them? (D6)")], "Owner + Team")
screen("Admin", "A9", "Brief page", "/admin/brands/[id]/briefs/[briefId]", "WE",
  ["btn:Accept|Send back|Decline", "tbl:Creator|Offer|Agreement|Shipping|Video/Meera N.|accepted|signed|delivered|approved", "txt:Thread with brand", "txt:Timeline"],
  [("b", "The creators sheet is the one place a deal is followed from offer to completion."),
   ("o", "Agreement can be sent before the deal is accepted, and shipping has no order rules. Add guards. (WR-10)")], "Owner + Team")
screen("Admin", "A10", "Add creators and offers", "/admin/campaigns/[id]/briefs/[briefId]/creators", "WE",
  ["ph:slot bar 3 of 4", "in:Search roster or paste names", "tbl:Creator|Fee x videos|Brand approval/Meera N.|Rs 6,000 x 2|asked", "btn:Send offers|Open to apply|Close applications"],
  [("b", "Blocks creators with no login, an invoice already, or a brand approval pending."), ("b", "Offers are sent from here; applicants are answered from the Offers panel.")], "Owner + Team")
screen("Admin", "A11", "Payments", "/admin/payments", "WE",
  ["tabs:To pay*|Sent back|Paid|Reports", "tbl:Creator|Invoice|Total|Bank/Meera N.|MA-014|Rs 12,000|changed 3 d ago", "btn:Record payment|Return invoice|Export CSV"],
  [("b", "Warns when a bank detail changed in the last 30 days. Payment must equal invoice total. UTR is recorded."),
   ("o", "Today any team member can record payments. Limit to founders and HR/finance? (D2)")], "Owner + Team")
screen("Admin", "A12", "Videos", "/admin/videos", "WE",
  ["ph:video list by brand", "btn:Approve|Ask for changes"],
  [("b", "Review also happens inside the brief page (A9).")], "Owner + Team")
screen("Admin", "A13", "Settings, lists", "/admin/settings, /lists", "WE",
  ["tabs:Account*|Lists", "list:Languages|Equipment", "btn:Add item"], [], "Owner + Team")
screen("Admin", "A14", "Team", "/admin/settings/team", "P",
  ["tbl:Name|Email|Role|Active/Dhruv|...|owner|yes", "btn:Add staff"],
  [("o", "Two roles only. Your four roles (owner, founder, HR with finance, executor) are not built. Decision D2.")], "Owner only")
screen("Admin", "A15", "System health", "/admin/settings/health", "WE",
  ["list:Errors|Failed emails|Journeys stuck|Integrity checks", "btn:Resolve"],
  [("b", "Also checks that anonymous visitors cannot read private tables."),
   ("b", "Health checks stop at migration 0052, so 0053 to 0063 are not covered (DB-14).")], "Owner only")
screen("Admin", "A16", "Search", "/admin (top bar)", "WE",
  ["in:Search creators, brands, campaigns", "list:Results"], [], "Owner + Team")
screen("Admin", "A17", "Older screens", "/admin/briefs, /briefs/requests, /finance, /action-required", "P",
  ["txt:Legacy lists and redirects", "txt:Not in the menu, reachable by back links"],
  [("o", "Delete these once a real journey test passes? (D12)")], "Owner + Team")

# ------------------------------------------------- PROTOTYPE vs APP (Phase 2)
PROTO_NOT_IN_APP = [
 ("Invoice number series suggestion (MA-014 then MA-015)", "admin prototype Q11", "Missing"),
 ("TDS line on invoice and payment; earnings after TDS", "admin, creator prototypes", "Missing (parked 30 Nov, but the agreement text promises TDS)"),
 ("Earnings by financial year with one tax download", "creator prototype", "Missing (admin payments has a FY filter)"),
 ("Usage rights per offer (where and for how long)", "creator Q2", "Missing"),
 ("Formal revision rounds and video version history", "admin, creator", "Partial: history table exists, no limit or round counter"),
 ("Creator leaves a deal after accepting", "creator prototype", "Partial: BCN can drop, creator can only decline an offer"),
 ("Disputes", "none, in no prototype", "Missing everywhere"),
 ("9:00 daily summary email to the team", "admin Q17", "Missing (Slack chosen on 12 Nov)"),
 ("Approve creator with 6 second Undo", "admin prototype", "Not verified, not found"),
 ("Radix primitives, no icon library", "admin Q16, decision 14 Nov", "Missing: lucide-react in 45 files"),
 ("Agreement plain-words summary above full text", "creator 3", "Missing"),
 ("WhatsApp reminders", "creator Q5", "Missing (email reminders exist)"),
 ("Brand: 4 email on/off switches", "brand prototype", "Missing"),
 ("Brand ideas: approve from email, timeline comments, wrap-up page, colleagues", "brand-ideas", "Missing"),
 ("Roster paging counted by the database", "admin", "Partial (done in browser)"),
 ("Old addresses redirect (/admin/briefs, /inbox, /leads)", "admin", "Partial"),
]

PROTO_DIFFERS = [
 "Brand approves every video (brand prototype) versus BCN approval is final and the brand only comments (decided 16 Nov, built).",
 "No Add a brief for brands (brand prototype) versus brands can request a brief and BCN accepts first (built).",
 "5-step creator application with Instagram (creator prototype) versus the form kept as it was (your instruction 14 Nov).",
 "Four admin roles (your brief) versus Owner and Team (prototype and code).",
]

# ----------------------------------------------------------- DECISIONS LIST
DECISIONS = [
 ("D1", "Brand self-signup", "Remove /brand/signup and the login link (recommended), or keep it as admin-approved invite only."),
 ("D2", "Admin roles", "Build the four roles with executors scoped to their own work (recommended), or keep owner and team."),
 ("D3", "Video storage", "Links for drafts plus Cloudflare Stream for approved finals (recommended), Supabase Storage, or links only and drop Stream from the stack."),
 ("D4", "Usage rights", "Add duration, exclusivity, paid-ads and territory fields on the brief, shown in the offer and agreement (recommended), or keep them offline."),
 ("D5", "Creator closes account", "Block while work is live and tell BCN (recommended), or allow always."),
 ("D6", "Brand notifications", "Email on key events: video approved, campaign paused, completed or cancelled, creator dropped (recommended), none, or everything."),
 ("D7", "Lead to brand", "One-click create brand from a lead (recommended), or stay manual."),
 ("D12", "Legacy screens", "Delete old brief lists, finance and action-required redirects, and merge the two creator campaign pages after one real journey test (recommended)."),
 ("D13", "Offer expiry notice", "Email the creator and add a To do for BCN (recommended), or stay silent."),
 ("D16", "After a brand approves a creator", "Send the offer automatically (recommended) or keep it manual."),
 ("D17", "Brand settings", "Add company details and email switches (as in your prototype) or keep password only."),
 ("D18", "To do list", "Keep derived (nothing stored) or add stored tasks with owner and done-by."),
 ("Q-TDS", "TDS and GST on invoices", "Needs your CA. Add TDS fields before launch, or after."),
 ("Q-DISPUTE", "Disputes and creator cancellation", "No prototype or code covers them. Define the path in Phase 4."),
]
