"""ER diagrams (SVG then PNG). Usage: python -I er.py <out_dir>
Tables and columns come from docs/audit/work/db-audit.md section 1 (final state at migration 0063).
Marker: PK primary key, FK foreign key. 'dead' tables are drawn grey."""
import sys, os, html
from playwright.sync_api import sync_playwright

esc = html.escape
INK = "#222"
FONT = "'Architects Daughter','Comic Sans MS','Segoe Print',cursive"
BW = 250
LINE = 19

def T(name, cols, dead=False, note=None):
    return dict(name=name, cols=cols, dead=dead, note=note)

ER1_TABLES = {
 "brands": T("brands", ["PK id", "auth_user_id > auth.users", "name", "contact_email", "status: active, inactive"]),
 "campaigns": T("campaigns", ["PK id", "FK brand_id > brands", "name", "status (6 values)", "owner_email, dates"]),
 "campaign_finance": T("campaign_finance", ["PK,FK campaign_id", "creator_budget (BCN only)", "brand_fee (never read)"]),
 "campaign_creators": T("campaign_creators", ["PK campaign_id + creator_id", "agreement / signed files", "dropped_at, settlement_*"]),
 "brief_pricing": T("brief_pricing", ["PK,FK brief_id", "creator_pay", "negotiable"]),
 "briefs": T("briefs", ["PK id", "FK brand_id > brands", "FK campaign_id > campaigns", "review_status, origin", "videos_wanted, statics_needed", "script_link, owner_email", "estimated_pay, max_budget (old)"]),
 "brief_creators": T("brief_creators", ["PK brief_id + creator_id", "decision: pending/accepted/rejected", "mou_*, shipping_*, completed_at", "commercial_rate (text copy)", "payment_completed_at"]),
 "brief_applications": T("brief_applications", ["PK id", "FK brief_id, creator_id", "status: pending/shortlisted/declined", "suggested_fee, fee_reason"]),
 "deal_offers": T("deal_offers", ["PK id", "FK brief_id + creator_id", "from_party: bcn, creator", "videos, fee_per_video, statics", "outcome"]),
 "brief_creator_tracking": T("brief_creator_tracking (the deal)", ["PK brief_id + creator_id", "offer_state (6 values)", "rate_per_video, rate_per_static", "videos, statics, offer_expires_at"]),
 "deliverables": T("deliverables", ["PK id", "FK brief_id, creator_id", "type: script, video", "content (link), slot 1-40", "status (4 values), revision"]),
 "video_comments": T("video_comments", ["PK id", "FK deliverable_id, brief_id", "author: brand, bcn", "body"]),
 "deliverable_revisions": T("deliverable_revisions", ["PK id", "FK deliverable_id", "revision, content, status"]),
 "creators": T("creators", ["PK id", "auth_user_id > auth.users", "full_name, city, email", "status: applied..rejected", "languages, equipment, bio"]),
 "invoices": T("invoices", ["PK id", "FK campaign_id, creator_id", "number, lines (json), total", "status: sent, returned, approved*, paid, void*", "pdf_path (unused)"]),
 "payments": T("payments", ["PK id", "FK invoice_id (unique)", "amount, reference (UTR)", "method, status (mostly unused values)"]),
}
ER1_POS = {  # (col, row)
 "brands": (0, 0), "campaigns": (0, 1), "campaign_finance": (0, 2), "campaign_creators": (0, 3),
 "brief_pricing": (1, 0), "briefs": (1, 1), "brief_creators": (1, 2), "brief_applications": (1, 3),
 "deal_offers": (2, 1), "brief_creator_tracking": (2, 2), "deliverables": (2, 3), "video_comments": (2, 4),
 "creators": (3, 2), "deliverable_revisions": (3, 4),
 "payments": (4, 0), "invoices": (4, 1),
}
ER1_EDGES = [
 ("campaigns", "brands"), ("briefs", "brands"), ("briefs", "campaigns"), ("campaign_finance", "campaigns"),
 ("campaign_creators", "campaigns"), ("campaign_creators", "creators"),
 ("brief_pricing", "briefs"), ("brief_creators", "briefs"), ("brief_creators", "creators"),
 ("brief_applications", "briefs"), ("brief_applications", "creators"),
 ("brief_creator_tracking", "brief_creators"), ("deal_offers", "brief_creators"),
 ("deliverables", "briefs"), ("deliverables", "creators"), ("video_comments", "deliverables"),
 ("deliverable_revisions", "deliverables"), ("invoices", "campaigns"), ("invoices", "creators"), ("payments", "invoices"),
]

ER2_TABLES = {
 "auth.users": T("auth.users (Supabase)", ["PK id", "email", "password hash"], note="creators and brands only; staff are NOT here"),
 "creators": T("creators", ["PK id", "auth_user_id (unique, nullable)", "status: applied, in_review,", "approved, rejected", "left_at, source"]),
 "categories": T("categories, content_styles", ["PK id", "slug, label", "sort_order, is_active"]),
 "creator_categories": T("creator_categories", ["PK creator_id + category_id"]),
 "creator_social_profiles": T("creator_social_profiles", ["PK id", "FK creator_id", "platform, handle", "follower_count"]),
 "creator_sample_links": T("creator_sample_links", ["PK id", "FK creator_id", "url (max 3 by trigger)"]),
 "creator_payout_details": T("creator_payout_details", ["PK id", "FK creator_id (unique)", "account_number, pan (encrypted)", "ifsc, upi_id, gstin", "bank_changed_at"]),
 "creator_shipping_addresses": T("creator_shipping_addresses", ["PK id", "FK creator_id (unique)", "recipient, phone, address"]),
 "creator_agreement_acceptances": T("creator_agreement_acceptances", ["PK id", "FK creator_id", "agreement_version", "accepted_at"]),
 "creator_instagram": T("creator_instagram", ["PK id", "creator_id (unique, nullable)", "claim_token, ig_user_id", "access_token_enc", "demographics json"]),
 "creator_messages": T("creator_messages", ["PK id", "FK brief_id, creator_id", "author: bcn, creator", "body, read_at"]),
 "admin_notes": T("admin_notes", ["PK id", "FK creator_id", "author uuid (no writer)"], dead=True),
}
ER2_POS = {
 "auth.users": (0, 0), "creators": (0, 1), "categories": (0, 2),
 "creator_categories": (1, 0), "creator_social_profiles": (1, 1), "creator_sample_links": (1, 2),
 "creator_payout_details": (2, 0), "creator_shipping_addresses": (2, 1), "creator_agreement_acceptances": (2, 2),
 "creator_instagram": (3, 0), "creator_messages": (3, 1), "admin_notes": (3, 2),
}
ER2_EDGES = [
 ("creators", "auth.users"), ("creator_categories", "creators"), ("creator_categories", "categories"),
 ("creator_social_profiles", "creators"), ("creator_sample_links", "creators"),
 ("creator_payout_details", "creators"), ("creator_shipping_addresses", "creators"),
 ("creator_agreement_acceptances", "creators"), ("creator_instagram", "creators"),
 ("creator_messages", "creators"), ("admin_notes", "creators"),
]

ER3_TABLES = {
 "brands": T("brands", ["PK id", "auth_user_id (unique)", "name, contact_email", "status, password_set_at"]),
 "leads": T("leads", ["PK id", "name, brand_name, email", "budget, message", "status: new, contacted, closed", "(no link to brands)"]),
 "staff_accounts": T("staff_accounts", ["PK id", "email (unique)", "role: owner, team", "password_hash, active"], note="admin login: staff are not Supabase users"),
 "admin_session_cutoffs": T("admin_session_cutoffs", ["PK email", "signed_out_at"]),
 "system_events": T("system_events", ["PK id", "level, source, message", "fingerprint, count", "resolved_at"]),
 "email_log": T("email_log", ["PK id", "to_email, subject", "delivered", "brief_id, creator_id, brand_id"]),
 "rate_limit_hits": T("rate_limit_hits", ["PK key", "window_start, count"]),
 "option_items": T("option_items", ["PK id", "list: language, equipment", "value, label, rtl"]),
 "brief_events": T("brief_events", ["PK id", "FK brief_id", "kind: activity, note", "summary"]),
 "brief_messages": T("brief_messages", ["PK id", "FK brief_id", "author: bcn, brand", "body"]),
 "brief_approvals": T("brief_approvals", ["PK id", "FK brief_id, creator_id", "stage_label", "status: pending, approved,", "changes_requested"]),
 "brief_reference_files": T("brief_reference_files", ["PK id", "FK brief_id", "path (storage)", "name, size"]),
 "brief_target_categories": T("brief_target_categories", ["PK brief_id + category_id"]),
 "brand_inquiries": T("brand_inquiries (replaced by leads)", ["old table, no writer"], dead=True),
 "admins": T("admins (never used)", ["PK user_id > auth.users", "email", "is_admin() policies depend on it"], dead=True),
}
ER3_POS = {
 "brands": (0, 0), "leads": (0, 1), "brand_inquiries": (0, 2),
 "staff_accounts": (1, 0), "admin_session_cutoffs": (1, 1), "admins": (1, 2),
 "system_events": (2, 0), "email_log": (2, 1), "rate_limit_hits": (2, 2),
 "option_items": (3, 0), "brief_events": (3, 1), "brief_messages": (3, 2),
 "brief_approvals": (4, 0), "brief_reference_files": (4, 1), "brief_target_categories": (4, 2),
}
ER3_EDGES = []


def box_h(t):
    return 30 + LINE * len(t["cols"]) + (LINE if t.get("note") else 0) + 8


def render(tables, pos, edges, title, gapx=70, gapy=60):
    ncol = max(c for c, r in pos.values()) + 1
    nrow = max(r for c, r in pos.values()) + 1
    maxh = max(box_h(tables[k]) for k in pos)
    cw, rh = BW + gapx, maxh + gapy
    W = 40 + ncol * cw
    H = 70 + nrow * rh
    xy = {k: (30 + c * cw, 56 + r * rh) for k, (c, r) in pos.items()}
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="{FONT}">',
           f'<rect width="{W}" height="{H}" fill="#fff"/>',
           f'<text x="30" y="32" font-size="22" font-weight="bold" fill="{INK}">{esc(title)}</text>']
    for a, b in edges:
        xa, ya = xy[a]; xb, yb = xy[b]
        ha, hb = box_h(tables[a]), box_h(tables[b])
        ca = (xa + BW / 2, ya + ha / 2); cb = (xb + BW / 2, yb + hb / 2)
        # attach at facing sides
        if abs(ca[0] - cb[0]) > BW:
            if ca[0] < cb[0]:
                p1 = (xa + BW, ya + ha / 2); p2 = (xb, yb + hb / 2)
            else:
                p1 = (xa, ya + ha / 2); p2 = (xb + BW, yb + hb / 2)
            xm = (p1[0] + p2[0]) / 2
            pts = f"{p1[0]},{p1[1]} {xm},{p1[1]} {xm},{p2[1]} {p2[0]},{p2[1]}"
        else:
            if ca[1] < cb[1]:
                p1 = (ca[0], ya + ha); p2 = (cb[0], yb)
            else:
                p1 = (ca[0], ya); p2 = (cb[0], yb + hb)
            ym = (p1[1] + p2[1]) / 2
            pts = f"{p1[0]},{p1[1]} {p1[0]},{ym} {p2[0]},{ym} {p2[0]},{p2[1]}"
        out.append(f'<polyline points="{pts}" fill="none" stroke="#1d5fa8" stroke-width="2.2"/>')
        out.append(f'<circle cx="{p1[0]}" cy="{p1[1]}" r="5" fill="#1d5fa8"/>')   # many side (child)
        out.append(f'<circle cx="{p2[0]}" cy="{p2[1]}" r="5" fill="#fff" stroke="#1d5fa8" stroke-width="2"/>')  # one side
    for k, (x, y) in xy.items():
        t = tables[k]; h = box_h(t)
        fill = "#ececec" if t["dead"] else "#fffefb"
        stroke = "#8a8a8a" if t["dead"] else INK
        out.append(f'<rect x="{x}" y="{y}" width="{BW}" height="{h}" rx="9" fill="{fill}" stroke="{stroke}" stroke-width="2.4"/>')
        out.append(f'<rect x="{x}" y="{y}" width="{BW}" height="26" rx="9" fill="{"#d8d8d8" if t["dead"] else "#e6e1d4"}" stroke="{stroke}" stroke-width="2.4"/>')
        out.append(f'<text x="{x + 8}" y="{y + 19}" font-size="14.5" font-weight="bold" fill="{INK}">{esc(t["name"])}{" (not used)" if t["dead"] and "not used" not in t["name"] and "never" not in t["name"] and "replaced" not in t["name"] else ""}</text>')
        for i, c in enumerate(t["cols"]):
            out.append(f'<text x="{x + 8}" y="{y + 44 + i * LINE}" font-size="12.5" fill="#333">{esc(c)}</text>')
        if t.get("note"):
            out.append(f'<text x="{x + 8}" y="{y + 44 + len(t["cols"]) * LINE}" font-size="12" fill="#a15c00" font-style="italic">{esc(t["note"][:42])}</text>')
    lx = W - 330
    out.append(f'<circle cx="{lx}" cy="26" r="5" fill="#1d5fa8"/><text x="{lx + 10}" y="31" font-size="12.5">many (child)</text>')
    out.append(f'<circle cx="{lx + 110}" cy="26" r="5" fill="#fff" stroke="#1d5fa8" stroke-width="2"/><text x="{lx + 120}" y="31" font-size="12.5">one (parent)</text>')
    out.append("</svg>")
    return "\n".join(out), W, H


if __name__ == "__main__":
    outdir = sys.argv[1]
    os.makedirs(outdir, exist_ok=True)
    items = [
      ("ER1", *render(ER1_TABLES, ER1_POS, ER1_EDGES, "ER 1: brand to campaign to deal to video to invoice to payment")),
      ("ER2", *render(ER2_TABLES, ER2_POS, ER2_EDGES, "ER 2: creator and everything that hangs off a creator")),
      ("ER3", *render(ER3_TABLES, ER3_POS, ER3_EDGES, "ER 3: brands, staff, logs and the rest (no foreign keys drawn between these)")),
    ]
    with sync_playwright() as p:
        br = p.chromium.launch(channel="chrome")
        pg = br.new_page(device_scale_factor=2)
        for name, svg, w, h in items:
            open(os.path.join(outdir, name + ".svg"), "w", encoding="utf-8").write(svg)
            pg.set_viewport_size({"width": int(w), "height": int(h)})
            pg.set_content("<link href='https://fonts.googleapis.com/css2?family=Architects+Daughter&display=swap' rel='stylesheet'><body style='margin:0'>" + svg + "</body>", wait_until="networkidle")
            pg.wait_for_timeout(150)
            pg.screenshot(path=os.path.join(outdir, name + ".png"), clip={"x": 0, "y": 0, "width": w, "height": h})
            print("ok", name, int(w), int(h))
        br.close()
