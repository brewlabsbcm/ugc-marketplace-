"""Build the lo-fi wireframe flow page.
Usage: python -I build_html.py <out.html>
"""
import sys, os, html
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import flowdata, screens, render_svg

esc = html.escape
LABEL_TXT = {"WE": "Working end to end", "P": "Partial", "UI": "UI only (not wired)", "B": "Broken", "M": "Missing"}
LABEL_CLS = {"WE": "ok", "P": "part", "UI": "ui", "B": "bad", "M": "miss"}

CSS = """
:root{--paper:#fbfaf6;--ink:#222;--soft:#6b6b6b;--fill:#ececec;--tint:#e6e1d4;--line:#222;--blue:#1d5fa8;--orange:#c4570a;--card:#fffefb;
--ok:#1b6e3a;--part:#a15c00;--bad:#b3261e;--miss:#5d5d5d}
@media (prefers-color-scheme:dark){:root{--paper:#1c1c1a;--ink:#ecebe6;--soft:#a5a39b;--fill:#34332f;--tint:#3b3a34;--line:#d8d6cf;--blue:#7db4f0;--orange:#f0a060;--card:#252522}}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font-family:'Architects Daughter','Segoe Print','Comic Sans MS',cursive;font-size:16px;line-height:1.45}
.wrap{max-width:1400px;margin:0 auto;padding:24px 18px 80px}
h1{font-size:2.2rem;margin:.2em 0}
h2.lane{font-size:2rem;margin:1.6em 0 .1em;border-bottom:3px solid var(--line);padding-bottom:4px}
h3{font-size:1.35rem;margin:1.6em 0 .4em}
.lede{max-width:900px}
.sk{border:2.4px solid var(--line);border-radius:14px 6px 16px 5px/6px 15px 5px 14px}
.legend{display:flex;gap:14px;flex-wrap:wrap;margin:14px 0 6px}
.legend span{padding:6px 12px;font-size:.95rem}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,430px),1fr));gap:22px;align-items:start}
.screen{background:var(--card);padding:0;overflow:hidden}
.cap{display:flex;justify-content:space-between;gap:8px;background:var(--tint);padding:6px 10px;border-bottom:2.4px solid var(--line);font-size:.92rem}
.cap b{white-space:nowrap}.cap i{font-style:normal;color:var(--soft);overflow-wrap:anywhere;text-align:right}
.bar{display:flex;gap:10px;flex-wrap:wrap;padding:6px 10px;background:var(--fill);border-bottom:2px solid var(--line);font-size:.85rem}
.bar u{font-weight:bold}
.body{padding:10px;display:flex;flex-direction:column;gap:8px}
.in{border:2px solid var(--line);border-radius:8px 4px 9px 4px/4px 9px 4px 8px;padding:4px 8px;background:var(--fill);font-size:.88rem;display:flex;justify-content:space-between;gap:8px}
.in span{color:var(--soft)}
.btns{display:flex;gap:8px;flex-wrap:wrap}
.btn{border:2.4px solid var(--line);border-radius:10px 4px 11px 4px/4px 11px 4px 10px;padding:3px 12px;background:var(--tint);font-size:.9rem}
.tabs{display:flex;gap:6px;flex-wrap:wrap}.tabs span{border:2px solid var(--line);border-bottom-width:0;padding:2px 10px;border-radius:8px 8px 0 0;font-size:.88rem}.tabs .on{background:var(--tint);font-weight:bold;text-decoration:underline}
.tblw{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:.8rem}th,td{border:1.6px solid var(--line);padding:3px 6px;text-align:left;white-space:nowrap}th{background:var(--tint)}
.kpis{display:flex;gap:8px;flex-wrap:wrap}.kpi{border:2px solid var(--line);border-radius:8px;padding:4px 10px;min-width:96px}.kpi b{display:block;font-size:1.1rem}.kpi span{font-size:.75rem;color:var(--soft)}
.ph{border:2px dashed var(--soft);color:var(--soft);padding:12px;text-align:center;font-size:.85rem;background:var(--fill);border-radius:8px}
.chk::before{content:"\\2610  "}.txt{font-size:.9rem}
.steps{display:flex;gap:6px;flex-wrap:wrap;font-size:.8rem}.steps span{border:2px solid var(--line);border-radius:14px;padding:1px 9px}.steps .on{background:var(--tint);font-weight:bold}
ul.l{margin:0;padding-left:1.1rem;font-size:.88rem}
.pill{display:inline-block;border:2px solid var(--line);border-radius:12px;padding:1px 10px;font-size:.8rem;width:fit-content}
.foot{display:flex;gap:8px;align-items:center;padding:6px 10px;border-top:2px solid var(--line);font-size:.8rem;flex-wrap:wrap}
.dot{flex:none;width:12px;height:12px;border-radius:50%;display:inline-block}
.dot.ok{background:var(--ok)}.dot.part{background:var(--part)}.dot.bad{background:var(--bad)}.dot.miss{background:var(--miss)}.dot.ui{background:var(--bad)}
.acc{margin-left:auto;color:var(--soft)}
.notes{display:flex;flex-direction:column;gap:6px;padding:8px 10px 10px;font-family:'Caveat','Segoe Script',cursive;font-size:1.15rem;line-height:1.2}
.n-b{color:var(--blue)}.n-o{color:var(--orange)}
.flow{background:#fff;padding:10px;margin:10px 0 4px;overflow-x:auto}
.flow svg{width:100%;min-width:760px;height:auto;display:block}
.flownote{font-family:'Caveat',cursive;font-size:1.15rem;color:var(--blue);margin:2px 0 18px}
.dec{border:3px solid var(--orange);border-radius:14px 6px 16px 5px/6px 15px 5px 14px;padding:14px 20px;margin-top:36px}
.dec h2{margin-top:0;color:var(--orange)}.dec ol{padding-left:1.3rem}.dec li{margin:6px 0}
table.simple{width:100%;font-size:.92rem}table.simple td,table.simple th{white-space:normal;vertical-align:top}
.sw .flow{padding:6px}
"""

def el(spec):
    k, _, v = spec.partition(":")
    if k == "in":
        lab, _, ex = v.partition("=")
        return f'<div class="in">{esc(lab)}<span>{esc(ex)}</span></div>'
    if k == "btn":
        return '<div class="btns">' + "".join(f'<span class="btn">{esc(b)}</span>' for b in v.split("|")) + "</div>"
    if k == "tabs":
        return '<div class="tabs">' + "".join(
            f'<span class="{"on" if t.endswith("*") else ""}">{esc(t.rstrip("*"))}</span>' for t in v.split("|")) + "</div>"
    if k == "tbl":
        parts = v.split("/")
        head = parts[0].split("|")
        rows = [r.split("|") for r in parts[1:]]
        # rows given flat: group by header width
        flat = []
        for r in rows:
            flat += r
        grouped = [flat[i:i + len(head)] for i in range(0, len(flat), len(head))]
        h = "<tr>" + "".join(f"<th>{esc(x)}</th>" for x in head) + "</tr>"
        b = "".join("<tr>" + "".join(f"<td>{esc(x)}</td>" for x in r) + "</tr>" for r in grouped)
        return f'<div class="tblw"><table>{h}{b}</table></div>'
    if k == "kpi":
        out = ""
        for it in v.split("|"):
            a, _, b = it.partition("=")
            out += f'<div class="kpi"><b>{esc(b)}</b><span>{esc(a)}</span></div>'
        return f'<div class="kpis">{out}</div>'
    if k == "txt":
        return f'<div class="txt">{esc(v)}</div>'
    if k == "ph":
        return f'<div class="ph">{esc(v)}</div>'
    if k == "chk":
        return f'<div class="txt chk">{esc(v)}</div>'
    if k == "steps":
        return '<div class="steps">' + "".join(
            f'<span class="{"on" if t.endswith("*") else ""}">{esc(t.rstrip("*"))}</span>' for t in v.split("|")) + "</div>"
    if k == "list":
        return '<ul class="l">' + "".join(f"<li>{esc(x)}</li>" for x in v.split("|")) + "</ul>"
    if k == "pill":
        return f'<span class="pill">{esc(v)}</span>'
    return f'<div class="txt">{esc(spec)}</div>'


def screen_card(panel, s):
    nav = screens.NAV[panel]
    bar = "".join(f"<span>{esc(n)}</span>" for n in nav)
    notes = "".join(f'<div class="n-{k}">&#8627; {esc(t)}</div>' for k, t in s["notes"])
    acc = f'<span class="acc">{esc(s["access"])}</span>' if s["access"] else ""
    return (f'<article class="screen sk" id="{s["id"]}"><div class="cap"><b>{s["id"]} &middot; {esc(s["name"])}</b><i>{esc(s["route"])}</i></div>'
            f'<div class="bar">{bar}</div><div class="body">{"".join(el(b) for b in s["body"])}</div>'
            f'<div class="foot"><span class="dot {LABEL_CLS[s["label"]]}"></span>{LABEL_TXT[s["label"]]}{acc}</div>'
            f'<div class="notes">{notes}</div></article>')


def build():
    out = [f"<!DOCTYPE html><html lang='en'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'>"
           f"<title>BCN flows, low-fi wireframes</title>"
           f"<meta name='claude:search' content='Low-fidelity hand-drawn style wireframes of every screen and flow in the BCN creator platform, grouped by public, creator, brand and admin panels. Shows flow diagrams with wired, partial, not wired and missing links, a cross-panel campaign swimlane, and a list of decisions needed. Whiteboard sketch look, no branding.'>"
           "<link href='https://fonts.googleapis.com/css2?family=Architects+Daughter&family=Caveat:wght@500&display=swap' rel='stylesheet'>"
           f"<style>{CSS}</style></head><body><div class='wrap'>"]
    out.append("<h1>BCN: every screen and flow, as built today</h1>")
    out.append("<p class='lede'>Structure only, no design. This is what the code does on 8 December 2026 (branch audit/cleanup), traced screen by screen from the repository, not from the docs. "
               "It covers the four panels (Public, Creator, Brand, Admin), every flow with the result, status change, who is told and what unlocks next, "
               "and one diagram of a campaign from first enquiry to closure. Each arrow is marked Wired, Partial, Not wired or Missing. "
               "Based on docs/audit/work/wiring-audit.md and the old prototypes in the project folder. Example names are made up. "
               "Not verified: anything that depends on the live database, Vercel settings, Meta, Resend or Slack, and how pages look in a browser.</p>")
    out.append("<div class='legend'>"
               "<span class='sk'>Screen card (grey boxes)</span><span class='sk' style='border-style:solid'>Placeholder: dashed grey box</span>"
               "<span class='sk n-b'>&#8627; Blue note: how it works</span><span class='sk n-o'>&#8627; Orange note: decision needed</span>"
               "<span class='sk'><span class='dot ok'></span> Working end to end</span><span class='sk'><span class='dot part'></span> Partial</span>"
               "<span class='sk'><span class='dot bad'></span> UI only or broken</span><span class='sk'><span class='dot miss'></span> Missing</span></div>")
    leg, _, _ = render_svg.legend_svg()
    out.append(f"<div class='flow sk'>{leg}</div>")
    out.append("<p class='lede'>Arrow colours: green Wired (every hop exists in code), amber Partial (works but something that should follow does not), red Not wired (the next step is expected and does not happen), grey Missing (not built at all).</p>")

    for panel in screens.PANELS:
        out.append(f"<h2 class='lane'>{panel}</h2><p class='lede'>{esc(screens.PANEL_INFO[panel])}</p>")
        out.append("<h3>Screens</h3><div class='grid'>" + "".join(screen_card(panel, s) for s in screens.S[panel]) + "</div>")
        out.append("<h3>Flows</h3>")
        for f in flowdata.FLOWS.get(panel, []):
            svg, w, h = render_svg.chain_svg(f)
            out.append(f"<h3 style='font-size:1.15rem'>{f['id']} &middot; {esc(f['title'])}</h3><div class='flow sk'>{svg}</div>")
            if f["note"]:
                out.append(f"<div class='flownote'>&#8627; {esc(f['note'])}</div>")

    out.append("<h2 class='lane'>One campaign, enquiry to closure</h2><p class='lede'>Who acts at every step and every hand-off, read left to right. The number in each box is the step. The coloured circle on each arrow says whether the hand-off is wired.</p>")
    steps = list(flowdata.CROSS)
    parts = [(0, 5), (5, 10), (10, 15), (15, len(steps))]
    for k, (a, b) in enumerate(parts, 1):
        chunk = list(steps[a:b])
        if b < len(steps):
            sid, ln, t, st, n = chunk[-1]
            chunk[-1] = (sid, ln, t, None, n)
        svg, w, h = render_svg.swim_svg(flowdata.LANES, chunk,
            f"Part {k} of {len(parts)}" + (f", continues at step {steps[b][0]}" if b < len(steps) else ", end"))
        out.append(f"<div class='flow sk sw'>{svg}</div>")
    out.append("<h3>Not in the lifecycle at all</h3><ul class='lede'>" + "".join(f"<li>{esc(m)}</li>" for m in flowdata.CROSS_MISSING) + "</ul>")

    out.append("<h2 class='lane'>In the old prototypes but not in the app</h2><div class='tblw'><table class='simple'><tr><th>Item</th><th>Where it appears</th><th>In the app</th></tr>")
    for a, b, c in screens.PROTO_NOT_IN_APP:
        out.append(f"<tr><td>{esc(a)}</td><td>{esc(b)}</td><td>{esc(c)}</td></tr>")
    out.append("</table></div><h3>In the app but different from the prototypes</h3><ul class='lede'>" + "".join(f"<li>{esc(x)}</li>" for x in screens.PROTO_DIFFERS) + "</ul>")
    out.append("<p class='lede'>Already built and matching the prototypes: the brief journey (slots, open to apply, drop with settlement, one optional budget), Owner and Team table, offers with 48 hour expiry and final offers, platform-made invoices, check-and-pay with the changed-bank warning, CSV and reports, pause and cancel.</p>")

    out.append("<div class='dec'><h2>Decisions before we build</h2><ol>" +
               "".join(f"<li><b>{esc(i)}. {esc(t)}.</b> {esc(d)}</li>" for i, t, d in screens.DECISIONS) + "</ol>"
               "<p>Every orange note above is one of these. Answer by number. The full list across database, security and lifecycle is in docs/audit/OPEN-QUESTIONS.md.</p></div>")
    out.append("</div></body></html>")
    return "".join(out)


if __name__ == "__main__":
    open(sys.argv[1], "w", encoding="utf-8").write(build())
    print("written", sys.argv[1], os.path.getsize(sys.argv[1]))
