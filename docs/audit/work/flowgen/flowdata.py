# Flow data for the BCN flow document. Every edge state is taken from
# docs/audit/work/wiring-audit.md section 4 (code evidence is cited there).
# State codes: W = Wired, P = Partial, N = Not wired, M = Missing.
# A node with ghost=True is something that should exist but does not.
#
# nodes: id -> (actor, title, detail)
# rows:  list of rows, each a list of node ids (3 per row at most)
# edges: (from, to, state, status_change, who_is_told, what_unlocks)

FLOWS = {}

def flow(panel, fid, title, nodes, rows, edges, note=""):
    FLOWS.setdefault(panel, []).append(
        dict(id=fid, title=title, nodes=nodes, rows=rows, edges=edges, note=note))

# ----------------------------------------------------------------- PUBLIC
flow("Public", "PF1", "Brand enquiry to brand account",
  {
   "a": ("Public", "Brand sends enquiry", "Form on /brands#contact"),
   "b": ("System", "Lead saved", "Owners emailed, brand gets a copy"),
   "c": ("Admin", "Lead shows in To-do", "Kind: lead"),
   "d": ("Admin", "Marks contacted or closed", "Only the status changes"),
   "e": ("Admin", "Re-types brand by hand", "New brand form"),
   "f": ("Admin", "Brand created, link sent", "Brand status: active"),
   "g": ("Admin", "Create brand from lead", "Button does not exist", True),
  },
  [["a", "b", "c"], ["g", "d", "e"], ["f"]],
  [
   ("a", "b", "W", "lead = new", "owners and the brand (email)", "item in To-do"),
   ("b", "c", "W", "none", "admin sees it on next visit", "follow-up"),
   ("c", "d", "W", "new > contacted/closed", "nobody", "nothing else unlocks"),
   ("d", "e", "N", "no link lead to brand", "nobody", "staff copy every field"),
   ("e", "f", "W", "brand = active", "brand (set-password email)", "brand can sign in"),
   ("c", "g", "M", "lead > brand", "-", "would save the re-typing"),
  ], "Spam protection: honeypot and 5 per 10 minutes per address. No CAPTCHA.")

flow("Public", "PF2", "Creator applies and gets in",
  {
   "a": ("Public", "Fills 5-step application", "/become-a-creator/apply"),
   "b": ("System", "Login and creator created", "Status: applied. Email + Slack"),
   "c": ("Admin", "Reviews in Creators queue", "Approve, in review, reject"),
   "d": ("Admin", "Approves", "Status: approved"),
   "e": ("Creator", "Sets password from email", "/creator/create-password"),
   "f": ("Creator", "Accepts platform agreement", "Gate before the portal"),
   "g": ("Admin", "Rejects", "Status: rejected, no email"),
   "h": ("Creator", "Dashboard: get ready", "Bank, address, Instagram"),
  },
  [["a", "b", "c"], ["g", "d", "e"], ["f", "h"]],
  [
   ("a", "b", "W", "creator = applied", "creator (email), team (Slack)", "queue item"),
   ("b", "c", "W", "none", "-", "admin reviews"),
   ("c", "d", "W", "applied > approved", "creator (password link)", "creator can set password"),
   ("d", "e", "W", "password set", "-", "agreement gate"),
   ("e", "f", "W", "agreement accepted", "-", "portal opens"),
   ("c", "g", "W", "applied > rejected", "nobody (decided)", "creator stays out"),
   ("f", "h", "W", "none", "-", "find work needs bank and address"),
  ], "Instagram verify on the form is Partial: it needs Meta app approval and keys (not verified).")

flow("Public", "PF3", "Brand self-signup (outside your decision)",
  {
   "a": ("Public", "Brand signs up", "/brand/signup, linked from /login"),
   "b": ("System", "Inactive brand created", "Status: inactive. Slack"),
   "c": ("Admin", "Switches brand to active", "To-do: brand_signup"),
   "d": ("Brand", "Sets password from link", "/brand/create-password"),
  },
  [["a", "b", "c"], ["d"]],
  [
   ("a", "b", "W", "brand = inactive", "team (Slack)", "To-do item"),
   ("b", "c", "W", "none", "-", "admin decides"),
   ("c", "d", "W", "inactive > active", "brand (email with link)", "portal access"),
  ], "Works, but your decision says brand accounts come only from admin. Decision D1.")

flow("Public", "PF4", "Forgot and reset password",
  {
   "a": ("Public", "Enters email", "/forgot-password"),
   "b": ("System", "Reset link emailed", "Only if an approved account exists"),
   "c": ("Public", "Opens link, sets new password", "/auth/callback, /reset-password"),
  },
  [["a", "b", "c"]],
  [
   ("a", "b", "W", "none", "account owner (email)", "link valid for a short time"),
   ("b", "c", "W", "password changed", "-", "sign in on /login"),
  ], "Admin staff use a different path: invite link plus emailed code.")

# ---------------------------------------------------------------- CREATOR
flow("Creator", "CF1", "Find work and apply",
  {
   "a": ("Creator", "Opens Find work", "Open briefs in own category"),
   "b": ("Creator", "Applies", "At the budget, or suggests a fee"),
   "c": ("System", "Application saved", "Status: pending. Slack"),
   "d": ("Admin", "Sees it under Applicants", "To-do: applicants"),
   "e": ("Admin", "Accepts at their price", "Deal agreed (RPC accept_application)"),
   "f": ("Admin", "Turns down", "Status: declined"),
  },
  [["a", "b", "c"], ["e", "d", "f"]],
  [
   ("a", "b", "W", "none", "-", "apply form (checks live, deadline, no deal)"),
   ("b", "c", "W", "application = pending", "team (Slack)", "applicant list"),
   ("c", "d", "W", "none", "-", "admin decides"),
   ("d", "e", "W", "deal agreed", "creator (email)", "agreement step"),
   ("d", "f", "W", "pending > declined", "creator (email)", "slot stays open"),
  ])

flow("Creator", "CF2", "Offer, counter, accept or decline",
  {
   "a": ("Admin", "Sends offer", "48 hours to answer"),
   "b": ("Creator", "Sees offer", "Email and badge on Offers"),
   "c": ("Creator", "Accepts", "RPC accept_deal"),
   "d": ("Creator", "Suggests a fee", "Reason required"),
   "e": ("Admin", "Answers the counter", "Accept, counter, final, withdraw"),
   "f": ("System", "Offer expires", "Daily cron, 00:30 UTC"),
  },
  [["a", "b", "c"], ["d", "e", "f"]],
  [
   ("a", "b", "W", "offer = offered", "creator (email)", "creator can answer"),
   ("b", "c", "P", "offered > accepted", "team (Slack only)", "BCN must then send the agreement; no email prompts it"),
   ("b", "d", "W", "offered > countered", "team (Slack, To-do)", "admin answers"),
   ("d", "e", "W", "answer recorded", "creator (email)", "deal agreed or new offer"),
   ("e", "f", "N", "offered > expired", "nobody", "slot freed silently"),
  ], "A creator's counter also expires in 48 hours if BCN is slow.")

flow("Creator", "CF3", "Agreement",
  {
   "a": ("Admin", "Sends agreement", "Link or PDF. Deal check missing"),
   "b": ("Creator", "Gets email, downloads", "Signs it"),
   "c": ("Creator", "Uploads signed copy", "File or external link"),
   "d": ("Admin", "Checks signed copy", "To-do: check_signed"),
   "e": ("Admin", "Accepts", "Script shared"),
   "f": ("Admin", "Asks for a new copy", "Feedback on creator dashboard"),
  },
  [["a", "b", "c"], ["e", "d", "f"]],
  [
   ("a", "b", "P", "agreement sent", "creator (email)", "creator can sign (no check that the deal is accepted)"),
   ("b", "c", "W", "signed copy stored", "team (Slack, To-do)", "admin check"),
   ("c", "d", "W", "none", "-", "-"),
   ("d", "e", "W", "agreement received", "creator (script email)", "script, shipping, video upload"),
   ("d", "f", "P", "feedback saved", "nobody by email (decided)", "creator uploads again"),
  ])

flow("Creator", "CF4", "Shipping and script",
  {
   "a": ("Admin", "Enters product and tracking", "Marks shipped"),
   "b": ("Creator", "Gets shipped email", "Sees tracking"),
   "c": ("Admin", "Marks delivered", "Sets video due date"),
   "d": ("Creator", "Sees script link", "After agreement accepted"),
   "e": ("Admin", "Flags product returned", "A date only"),
  },
  [["a", "b", "c"], ["d", "e"]],
  [
   ("a", "b", "P", "shipped", "creator (email)", "no check that agreement is signed or deal agreed"),
   ("b", "c", "P", "delivered", "nobody (no email)", "due date reminders start"),
   ("c", "d", "W", "script shared", "creator (email, first time)", "video upload"),
   ("d", "e", "P", "returned date", "nobody", "nothing follows"),
  ])

flow("Creator", "CF5", "Video delivery, review and revisions",
  {
   "a": ("Creator", "Pastes video link", "Drive, YouTube. No file upload"),
   "b": ("System", "Video waiting for BCN", "Status: pending_admin. Brand can see it"),
   "c": ("Admin", "Approves", "Status: approved"),
   "d": ("Admin", "Asks for changes", "Status: rejected + feedback"),
   "e": ("Creator", "Resubmits", "DB allows it only after changes asked"),
   "g": ("Creator", "Upload a file", "No storage, no Stream", True),
  },
  [["a", "b", "c"], ["g", "d", "e"]],
  [
   ("a", "b", "P", "pending_admin", "brand (email), team (Slack)", "link, not a file: creator can still edit or delete it"),
   ("b", "c", "W", "pending > approved", "creator (email); brand NOT told", "invoice step, completion"),
   ("b", "d", "W", "pending > rejected", "creator (email)", "revision loop"),
   ("d", "e", "W", "rejected > pending_admin", "team (Slack)", "BCN reviews again"),
   ("a", "g", "M", "file stored", "-", "approved finals kept safe"),
  ], "No limit on revision rounds. Brand sees the video on submit and may comment but cannot approve.")

flow("Creator", "CF6", "Invoice and payment",
  {
   "a": ("System", "Invoice unlocks", "All approved, agreement, bank + PAN"),
   "b": ("Creator", "Sends invoice", "Built by the platform"),
   "c": ("Admin", "Check and pay", "Records payment with UTR"),
   "d": ("Creator", "Gets paid email", "Invoice: paid"),
   "e": ("Admin", "Returns invoice", "With a reason"),
   "f": ("Creator", "Fixes and resends", "Status: sent again"),
  },
  [["a", "b", "c"], ["f", "e", "d"]],
  [
   ("a", "b", "W", "ready to invoice", "creator (email)", "send button"),
   ("b", "c", "W", "invoice = sent", "team (Slack, To-do)", "payments screen"),
   ("c", "d", "W", "sent > paid (DB)", "creator (email with UTR)", "campaign can complete"),
   ("c", "e", "W", "sent > returned", "creator (email)", "creator edits"),
   ("e", "f", "W", "returned > sent", "team (Slack)", "check again"),
  ], "Any team member can record payments and return invoices today (no finance role).")

flow("Creator", "CF7", "Close own account",
  {
   "a": ("Creator", "Clicks Close account", "Settings"),
   "b": ("System", "Login blocked", "Status: rejected, left_at set"),
   "c": ("Admin", "Is told, handles live deals", "Does not happen", True),
  },
  [["a", "b", "c"]],
  [
   ("a", "b", "N", "approved > rejected", "nobody", "no check for agreed work, offers or unpaid invoice"),
   ("b", "c", "M", "-", "team should be told", "campaign blocked from completing"),
  ], "Finding WR-03.")

flow("Creator", "CF8", "Messages with BCN",
  {
   "a": ("Creator", "Writes on a campaign", "Campaign messages"),
   "b": ("Admin", "Replies", "Creator thread in admin"),
   "c": ("Creator", "Reads reply", "Email sent"),
  },
  [["a", "b", "c"]],
  [
   ("a", "b", "P", "message saved", "team: how it is shown is Not verified", "-"),
   ("b", "c", "W", "none", "creator (email)", "-"),
  ])

# ------------------------------------------------------------------ BRAND
flow("Brand", "BF1", "First sign-in",
  {
   "a": ("Admin", "Creates brand", "Status: active"),
   "b": ("Brand", "Gets set-password email", "Opens link"),
   "c": ("Brand", "Sets password", "Portal opens"),
  },
  [["a", "b", "c"]],
  [
   ("a", "b", "W", "brand created", "brand (email)", "link"),
   ("b", "c", "P", "password_set_at", "-", "portal (a brand can skip this step; WR-21)"),
  ])

flow("Brand", "BF2", "Request a campaign or brief",
  {
   "a": ("Brand", "Fills new brief", "Draft or send"),
   "b": ("System", "Request created", "Brief pending; campaign requested"),
   "c": ("Admin", "Reviews request", "To-do: request"),
   "d": ("Admin", "Accepts", "Brief approved, campaign live"),
   "e": ("Admin", "Sends back with note", "Brief returns to draft"),
   "f": ("Admin", "Declines with reason", "Brief declined"),
  },
  [["a", "b", "c"], ["f", "e", "d"]],
  [
   ("a", "b", "W", "draft > pending", "brand (email), team (Slack)", "request in To-do"),
   ("b", "c", "W", "none", "-", "admin reviews"),
   ("c", "d", "W", "pending > approved", "brand (email)", "casting step"),
   ("c", "e", "W", "pending > draft + note", "brand (email)", "brand edits and resends"),
   ("c", "f", "W", "pending > declined", "brand (email)", "closed"),
  ], "Making a requested campaign live without accepting a brief tells the brand nothing.")

flow("Brand", "BF3", "Approve creator profiles (optional)",
  {
   "a": ("Admin", "Asks brand to approve", "Per creator, optional"),
   "b": ("Brand", "Sees profile on Approvals", "Email sent"),
   "c": ("Brand", "Approves or asks for changes", "Status on approval row"),
   "d": ("Admin", "Sends offers by hand", "Offers were on hold"),
  },
  [["a", "b", "c"], ["d"]],
  [
   ("a", "b", "W", "approval = pending", "brand (email)", "offers held for that creator"),
   ("b", "c", "W", "pending > approved", "team (Slack, To-do)", "send_offer item"),
   ("c", "d", "P", "none", "-", "offers are not sent automatically after a yes"),
  ])

flow("Brand", "BF4", "Watch and comment on videos",
  {
   "a": ("Creator", "Submits video", "Link"),
   "b": ("Brand", "Opens Videos, comments", "Brand cannot approve"),
   "c": ("Admin", "Sees comment", "To-do: brand_comment"),
   "d": ("Admin", "Passes it to the creator", "By hand"),
   "e": ("Admin", "Approves video", "Final"),
   "f": ("Brand", "Is told it is approved", "Does not happen", True),
  },
  [["a", "b", "c"], ["d", "e", "f"]],
  [
   ("a", "b", "W", "brand sees on submit", "brand (email)", "comment box"),
   ("b", "c", "W", "comment saved", "team (Slack, timeline)", "admin reads"),
   ("c", "d", "P", "none", "creator only if admin writes", "revision request is manual"),
   ("d", "e", "W", "approved", "creator (email)", "invoice step"),
   ("e", "f", "N", "-", "brand NOT told", "brand sees it on next visit only"),
  ], "BCN replies on a comment are not notified to the brand either.")

flow("Brand", "BF5", "Campaign changes the brand is not told about",
  {
   "a": ("Admin", "Pauses, completes, reopens, cancels", "Campaign status"),
   "b": ("Brand", "Sees new status", "Only on next visit"),
   "c": ("Brand", "Email on key events", "Missing", True),
  },
  [["a", "b", "c"]],
  [
   ("a", "b", "N", "campaign status", "brand: only for a cancelled pending request", "-"),
   ("b", "c", "M", "-", "brand", "decision D6"),
  ])

# ------------------------------------------------------------------ ADMIN
flow("Admin", "AF1", "Admin sign-in and staff invites",
  {
   "a": ("Admin", "Email + password", "/login"),
   "b": ("System", "6-digit code emailed", "Code is in the email subject"),
   "c": ("Admin", "Enters code", "Session cookie, 12 hours"),
   "d": ("Admin", "Owner adds staff", "Team > owner or team"),
   "e": ("Admin", "Staff set password", "Invite link"),
   "f": ("System", "Sign-in alert to owners", "Described in comments, not built", True),
  },
  [["a", "b", "c"], ["d", "e", "f"]],
  [
   ("a", "b", "W", "none", "staff (email)", "code step"),
   ("b", "c", "W", "session created", "-", "admin portal"),
   ("c", "d", "W", "staff row", "staff (invite email)", "invite"),
   ("d", "e", "W", "password set", "-", "sign in"),
   ("c", "f", "M", "-", "owners", "SV-05"),
  ], "A password reset does not end existing sessions (SV-06).")

flow("Admin", "AF2", "Build a campaign and cast creators",
  {
   "a": ("Admin", "Creates campaign", "Brand, name, dates, optional budget"),
   "b": ("Admin", "Accepts or writes brief", "Slots, fee, products"),
   "c": ("Admin", "Adds creators", "Roster or pasted list"),
   "d": ("Admin", "Sends offers", "Or opens brief to apply"),
   "e": ("Creator", "Answers (see CF2, CF1)", "Deal agreed"),
   "f": ("System", "Brief fills, applications close", "Last slot agreed"),
  },
  [["a", "b", "c"], ["d", "e", "f"]],
  [
   ("a", "b", "W", "campaign = live", "brand: not told (P)", "brief step"),
   ("b", "c", "W", "brief approved", "brand (email)", "creators step"),
   ("c", "d", "W", "offers: offered", "creator (email)", "creator answers"),
   ("d", "e", "W", "-", "-", "-"),
   ("e", "f", "W", "slots full", "waiting applicants stay until closed", "agreements"),
  ], "Offers are blocked for creators with no login, an invoice already, or a brand approval pending.")

flow("Admin", "AF3", "Complete a campaign",
  {
   "a": ("Admin", "Completes campaign", "Needs an agreed deal and zero blockers"),
   "b": ("System", "Briefs close, waiting applicants declined", "Status: completed"),
   "c": ("Brand", "Brand and creators told", "Does not happen", True),
  },
  [["a", "b", "c"]],
  [
   ("a", "b", "W", "live > completed", "waiting applicants (email)", "reopen possible"),
   ("b", "c", "N", "-", "brand and creators NOT told", "they see it on next visit"),
  ], "Blockers are checked in the database: unpaid creators, unapproved videos, open offers (0063 campaign_blockers).")

flow("Admin", "AF3b", "Pause, cancel and drop a creator",
  {
   "p": ("Admin", "Pauses", "Offer clocks extended. Creators emailed"),
   "h": ("Admin", "Campaign live", "Starting point"),
   "x": ("Admin", "Cancels", "Only before anyone agreed. Offers withdrawn"),
   "d": ("Owner", "Drops a creator", "Records what is owed, zero allowed"),
  },
  [["p", "h", "x"], ["d"]],
  [
   ("h", "p", "W", "live > paused", "creators (email); brand not told", "resume later"),
   ("h", "x", "W", "live > cancelled", "creators (email); brand only if request pending", "closed"),
   ("h", "d", "W", "decision > rejected, slot freed", "creator (email)", "slot can be re-cast"),
  ], "No dispute path and no creator-initiated cancellation exist.")

flow("Admin", "AF4", "Roles and permissions",
  {
   "a": ("Admin", "Owner or team", "Two roles only"),
   "b": ("Admin", "Founder, HR and finance, executor", "Four roles you decided", True),
   "c": ("Admin", "Executor sees own work only", "Scoped by owner_email", True),
  },
  [["a", "b", "c"]],
  [
   ("a", "b", "M", "-", "-", "role set differs from your decision"),
   ("b", "c", "M", "-", "-", "any team member sees every campaign today"),
  ], "Finding WR-02. Decision D2.")


# ------------------------------------------------------------ CROSS PANEL
# lane order top to bottom
LANES = ["Public", "Brand", "Admin", "Creator", "System"]

# step: (id, lane, text, state of the arrow to the next step, note)
CROSS = [
 ("1", "Public", "Brand sends an enquiry", "W", "lead saved, owners emailed"),
 ("2", "Admin", "Lead in To-do, BCN contacts brand", "W", "status only"),
 ("3", "Admin", "Creates brand account, sends link", "P", "re-typed by hand"),
 ("4", "Brand", "Sets password, signs in", "W", "can skip (WR-21)"),
 ("5", "Brand", "Requests campaign and brief", "W", "request + Slack"),
 ("6", "Admin", "Accepts, sends back or declines", "W", "brand emailed"),
 ("7", "Admin", "Casts: add creators, or open to apply", "W", "slots"),
 ("8", "Brand", "Approves creator profiles (optional)", "P", "offers manual"),
 ("9", "Admin", "Sends offers (48 h)", "W", "creator emailed"),
 ("10", "Creator", "Accepts, counters or declines", "P", "expiry silent"),
 ("11", "Admin", "Sends agreement; creator signs; BCN accepts", "W", "script shared"),
 ("12", "Admin", "Ships product, marks delivered", "P", "no order checks"),
 ("13", "Creator", "Submits video link", "P", "link, not file"),
 ("14", "Brand", "Sees video, comments", "W", "Slack to BCN"),
 ("15", "Admin", "Approves or asks changes", "N", "brand not told"),
 ("16", "Creator", "Sends invoice when unlocked", "W", "Slack"),
 ("17", "Admin", "Checks, records payment (UTR)", "W", "creator emailed"),
 ("18", "Admin", "Completes campaign", "P", "brand not told"),
 ("19", "System", "Campaign closed, briefs closed", "W", "-"),
]

# things that should exist in the lifecycle but do not
CROSS_MISSING = [
 "Usage rights (period, exclusivity, paid ads) between steps 9 and 11",
 "Revision limit between steps 13 and 15",
 "Creator-initiated cancellation after accepting",
 "Dispute path (late, wrong or unpaid)",
 "Brand told: video approved, campaign paused or closed",
 "Offer expiry notice to creator and BCN",
 "TDS on invoice and payment",
]
