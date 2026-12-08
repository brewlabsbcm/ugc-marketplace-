"""SVG renderers for BCN flow diagrams. No dependencies.

Chain diagram rules (kept simple so diagrams stay readable):
 - at most 3 nodes per row
 - an edge joins two neighbours in the same row, or a node to any node in the
   NEXT row
"""
import html

NW, NH = 250, 128          # node size
GX, GY = 262, 200          # gap between nodes (x) and between rows (y)
MX, MY = 30, 20            # margins
CARD_W = 204

STATE = {
    "W": ("WIRED", "#1b6e3a"),
    "P": ("PARTIAL", "#a15c00"),
    "N": ("NOT WIRED", "#b3261e"),
    "M": ("MISSING", "#5d5d5d"),
}
ACTOR_FILL = {
    "Public": "#ececec", "Creator": "#dfe9f6", "Brand": "#e3f1e3",
    "Admin": "#f6ecd6", "Owner": "#f6ecd6", "System": "#efe3f3",
}
INK = "#222222"
FONT = "'Architects Daughter','Comic Sans MS','Segoe Print',cursive"


def esc(t):
    return html.escape(t, quote=True)


def wrap(text, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        if len(cur) + len(w) + (1 if cur else 0) <= width:
            cur = (cur + " " + w).strip()
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines or [""]


def text_block(x, y, lines, size, anchor="start", weight="normal", fill=INK, lh=None, italic=False):
    lh = lh or size + 3
    out = []
    for i, ln in enumerate(lines):
        out.append(
            f'<text x="{x}" y="{y + i * lh}" font-size="{size}" text-anchor="{anchor}" '
            f'font-weight="{weight}" fill="{fill}"{" font-style=\"italic\"" if italic else ""}>{esc(ln)}</text>')
    return "\n".join(out)


def node_svg(x, y, n):
    actor, title, detail = n[0], n[1], n[2]
    ghost = len(n) > 3 and n[3]
    fill = "#ffffff" if ghost else ACTOR_FILL.get(actor, "#fff")
    stroke = "#8a8a8a" if ghost else INK
    out = [f'<g>',
           f'<rect x="{x}" y="{y}" width="{NW}" height="{NH}" rx="10" ry="6" fill="{fill}" '
           f'stroke="{stroke}" stroke-width="2.4"/>',
           f'<line x1="{x}" y1="{y + 26}" x2="{x + NW}" y2="{y + 26}" stroke="{stroke}" stroke-width="1.4"/>']
    label = actor.upper() + ("  (NOT BUILT)" if ghost else "")
    out.append(text_block(x + 10, y + 19, [label], 13, weight="bold", fill="#555"))
    tl = wrap(title, 24)[:2]
    out.append(text_block(x + 10, y + 49, tl, 17, weight="bold", fill="#8a8a8a" if ghost else INK, lh=20))
    dl = wrap(detail, 31)[:3]
    out.append(text_block(x + 10, y + 49 + 20 * len(tl) + 6, dl, 14, fill="#444", lh=17))
    out.append('</g>')
    return "\n".join(out)


def marker_defs():
    out = ["<defs>"]
    for k, (_, col) in STATE.items():
        out.append(f'<marker id="ah{k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="14" markerHeight="14" markerUnits="userSpaceOnUse" '
                   f'orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{col}"/></marker>')
    out.append("</defs>")
    return "\n".join(out)


def card_svg(cx, cy_top, state, status, tells, unlocks):
    tag, col = STATE[state]
    lines = []
    for lab, val in (("status", status), ("tells", tells), ("unlocks", unlocks)):
        if val and val != "-":
            lines += wrap(f"{lab}: {val}", 27)[:3]
    lines = lines[:7]
    h = 30 + 17 * len(lines) + 8
    x = cx - CARD_W / 2
    out = [f'<rect x="{x}" y="{cy_top}" width="{CARD_W}" height="{h}" rx="8" fill="#fffef8" stroke="{col}" stroke-width="2"/>',
           f'<rect x="{x}" y="{cy_top}" width="{CARD_W}" height="22" rx="8" fill="{col}"/>',
           f'<text x="{cx}" y="{cy_top + 16}" font-size="13" font-weight="bold" text-anchor="middle" fill="#fff">{tag}</text>']
    out.append(text_block(x + 8, cy_top + 40, lines, 13, fill=INK, lh=17))
    return "\n".join(out), h


def chain_svg(flow):
    nodes, rows, edges = flow["nodes"], flow["rows"], flow["edges"]
    pos = {}
    for r, row in enumerate(rows):
        for c, nid in enumerate(row):
            pos[nid] = (MX + c * (NW + GX), MY + r * (NH + GY), r, c)
    ncols = max(len(r) for r in rows)
    W = MX * 2 + ncols * NW + (ncols - 1) * GX
    H = MY * 2 + len(rows) * NH + (len(rows) - 1) * GY
    body, cards = [], []
    down_count = {}
    for (a, b, st, status, tells, unlocks) in edges:
        xa, ya, ra, ca = pos[a]
        xb, yb, rb, cb = pos[b]
        col = STATE[st][1]
        sw = 3.2
        if ra == rb:
            assert abs(ca - cb) == 1, f"{flow['id']}: edge {a}->{b} not adjacent"
            ymid = ya + NH / 2
            if cb > ca:
                x1, x2 = xa + NW, xb
            else:
                x1, x2 = xa, xb + NW
            body.append(f'<line x1="{x1}" y1="{ymid}" x2="{x2}" y2="{ymid}" stroke="{col}" stroke-width="{sw}" marker-end="url(#ah{st})"/>')
            cx = (x1 + x2) / 2
            card, h = card_svg(cx, ymid - 60 + 2, st, status, tells, unlocks)
            cards.append(card)
        else:
            assert rb == ra + 1, f"{flow['id']}: edge {a}->{b} not to next row"
            xs, xt = xa + NW / 2, xb + NW / 2
            ys, yt = ya + NH, yb
            k = down_count.get(a, 0)
            down_count[a] = k + 1
            ych = ys + 16 + 12 * k
            if abs(xs - xt) < 1:
                body.append(f'<line x1="{xs}" y1="{ys}" x2="{xt}" y2="{yt - 2}" stroke="{col}" stroke-width="{sw}" marker-end="url(#ah{st})"/>')
            else:
                body.append(f'<polyline points="{xs},{ys} {xs},{ych} {xt},{ych} {xt},{yt - 2}" fill="none" stroke="{col}" stroke-width="{sw}" marker-end="url(#ah{st})"/>')
            card, h = card_svg(xt, ys + 52, st, status, tells, unlocks)
            cards.append(card)
    nodes_svg = []
    for nid, (x, y, _, _) in pos.items():
        nodes_svg.append(node_svg(x, y, nodes[nid]))
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" '
           f'font-family="{FONT}"><rect width="{W}" height="{H}" fill="#ffffff"/>'
           + marker_defs() + "\n".join(body) + "\n".join(nodes_svg) + "\n".join(cards) + "</svg>")
    return svg, W, H


# ---------------------------------------------------------------- swimlane
LW = 120        # lane label width
BW, BH = 190, 112
SGX = 56
LH = 140
TOP = 46


def swim_svg(lanes, steps, title):
    """steps: list of (id, lane, text, state_to_next, note). state of the last is ignored."""
    n = len(steps)
    W = LW + n * BW + (n - 1) * SGX + 40
    H = TOP + len(lanes) * LH + 20
    lane_y = {ln: TOP + i * LH for i, ln in enumerate(lanes)}
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="{FONT}">',
           f'<rect width="{W}" height="{H}" fill="#fff"/>', marker_defs()]
    out.append(text_block(12, 28, [title], 18, weight="bold"))
    for ln in lanes:
        y = lane_y[ln]
        out.append(f'<rect x="4" y="{y}" width="{W - 8}" height="{LH}" fill="{ACTOR_FILL.get(ln, "#fff")}" fill-opacity="0.45" stroke="{INK}" stroke-width="1.4"/>')
        out.append(text_block(14, y + LH / 2 + 5, [ln.upper()], 15, weight="bold", fill="#555"))
    boxes = {}
    for i, (sid, ln, text, st, note) in enumerate(steps):
        x = LW + i * (BW + SGX)
        y = lane_y[ln] + (LH - BH) / 2
        boxes[i] = (x, y)
    # edges first
    for i in range(n - 1):
        sid, ln, text, st, note = steps[i]
        if st is None:
            continue
        x1, y1 = boxes[i][0] + BW, boxes[i][1] + BH / 2
        x2, y2 = boxes[i + 1][0], boxes[i + 1][1] + BH / 2
        col = STATE[st][1]
        xm = (x1 + x2) / 2
        if abs(y1 - y2) < 1:
            out.append(f'<line x1="{x1}" y1="{y1}" x2="{x2 - 1}" y2="{y2}" stroke="{col}" stroke-width="3.2" marker-end="url(#ah{st})"/>')
        else:
            out.append(f'<polyline points="{x1},{y1} {xm},{y1} {xm},{y2} {x2 - 1},{y2}" fill="none" stroke="{col}" stroke-width="3.2" marker-end="url(#ah{st})"/>')
        ymid = (y1 + y2) / 2
        out.append(f'<circle cx="{xm}" cy="{ymid}" r="11" fill="{col}"/>')
        out.append(f'<text x="{xm}" y="{ymid + 5}" font-size="14" font-weight="bold" fill="#fff" text-anchor="middle">{st}</text>')
    for i, (sid, ln, text, st, note) in enumerate(steps):
        x, y = boxes[i]
        out.append(f'<rect x="{x}" y="{y}" width="{BW}" height="{BH}" rx="9" fill="#fff" stroke="{INK}" stroke-width="2.4"/>')
        out.append(f'<circle cx="{x + 15}" cy="{y + 15}" r="12" fill="{INK}"/>')
        out.append(f'<text x="{x + 15}" y="{y + 20}" font-size="13" font-weight="bold" fill="#fff" text-anchor="middle">{esc(sid)}</text>')
        tl = wrap(text, 17)[:3]
        out.append(text_block(x + 34, y + 20, tl, 14, weight="bold", lh=16))
        nl = wrap(note, 26)[:2]
        out.append(text_block(x + 10, y + BH - 8 - 14 * (len(nl) - 1), nl, 12, fill="#555", italic=True, lh=14))
    out.append("</svg>")
    return "\n".join(out), W, H


def legend_svg():
    W, H = 900, 70
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="{FONT}">',
           f'<rect width="{W}" height="{H}" fill="#fff"/>', marker_defs()]
    x = 20
    for k in "WPNM":
        tag, col = STATE[k]
        out.append(f'<line x1="{x}" y1="35" x2="{x + 60}" y2="35" stroke="{col}" stroke-width="3.2" marker-end="url(#ah{k})"/>')
        out.append(f'<text x="{x + 70}" y="41" font-size="17" font-weight="bold" fill="{col}">{tag}</text>')
        x += 215
    return "\n".join(out) + "</svg>", W, H
