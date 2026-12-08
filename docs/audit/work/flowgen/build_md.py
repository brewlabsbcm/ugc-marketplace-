"""Emit the flow document as markdown (images referenced by relative path).
Usage: python -I build_md.py <out.md>   (run from anywhere; image paths are relative to the md)
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import flowdata, screens

LABEL = {"WE": "Working end to end", "P": "Partial", "UI": "UI only (not wired)", "B": "Broken", "M": "Missing"}
STATE = {"W": "Wired", "P": "Partial", "N": "Not wired", "M": "Missing"}

def cell(t):
    return str(t).replace("|", "/").replace("\n", " ")

def build():
    o = []
    o.append("# BCN flows: every screen and flow, panel by panel\n")
    o.append("Date: 2026-12-08. Branch: audit/cleanup. Source: the code, traced screen by screen (docs/audit/work/wiring-audit.md), plus the old prototypes in the project folder. Where the docs and the code disagree, the code is shown. Not verified: anything that depends on the live database, Vercel, Meta, Resend or Slack settings, and how pages look in a browser.\n")
    o.append("The same content is in the wireframe page docs/audit/flows/BCN-Flows.html (open it in a browser: it shows the screens as low-fidelity wireframes).\n")
    o.append("## How to read the diagrams\n")
    o.append("![legend](img/legend.png)\n")
    o.append("Every box is a step and says who acts (Public, Creator, Brand, Admin, System). Every arrow is a hand-off and carries three facts: the status change, who is told, and what it unlocks next. Its colour and its tag say whether the hand-off is built:\n")
    o.append("- **Wired**: every hop exists in the code.\n- **Partial**: it works, but something that should follow does not, or a check is missing.\n- **Not wired**: the next step is expected and does not happen.\n- **Missing**: not built at all. Grey boxes marked NOT BUILT are things that should exist and do not.\n")
    o.append("Screens are labelled Working end to end, Partial, UI only, Broken or Missing. No screen was found Broken or UI only.\n")

    n = 0
    for panel in screens.PANELS:
        o.append(f"## {panel} panel\n")
        o.append(screens.PANEL_INFO[panel] + "\n")
        o.append("### Screens\n")
        o.append("| ID | Screen | Route | State | Who | Notes |")
        o.append("|---|---|---|---|---|---|")
        for s in screens.S[panel]:
            notes = " ".join(("[Decision] " if k == "o" else "") + t for k, t in s["notes"])
            o.append(f"| {s['id']} | {cell(s['name'])} | {cell(s['route'])} | {LABEL[s['label']]} | {cell(s['access'] or '-')} | {cell(notes) or '-'} |")
        o.append("")
        o.append("### Flows\n")
        for f in flowdata.FLOWS.get(panel, []):
            o.append(f"#### {f['id']}. {f['title']}\n")
            o.append(f"![{f['id']}](img/{f['id']}.png)\n")
            o.append("| From | To | Arrow | Status change | Who is told | What unlocks |")
            o.append("|---|---|---|---|---|---|")
            for (a, b, st, status, tells, unlocks) in f["edges"]:
                o.append(f"| {cell(f['nodes'][a][1])} | {cell(f['nodes'][b][1])} | {STATE[st]} | {cell(status)} | {cell(tells)} | {cell(unlocks)} |")
            o.append("")
            if f["note"]:
                o.append(f"Note: {f['note']}\n")
    o.append("## One campaign, enquiry to closure\n")
    o.append("Who acts at every step and every hand-off. Read left to right across four parts. The number in each box is the step. The letter in each circle on an arrow is W (Wired), P (Partial), N (Not wired) or M (Missing).\n")
    for k in range(1, 5):
        o.append(f"![campaign part {k}](img/X{k}.png)\n")
    o.append("| Step | Who | What | Hand-off to next | Note |")
    o.append("|---|---|---|---|---|")
    for (i, lane, text, st, note) in flowdata.CROSS:
        o.append(f"| {i} | {lane} | {cell(text)} | {STATE.get(st, '-')} | {cell(note)} |")
    o.append("\n### Not in the lifecycle at all\n")
    for m in flowdata.CROSS_MISSING:
        o.append(f"- {m}")
    o.append("\n## In the prototypes but not in the app\n")
    o.append("| Item | Where it appears | In the app |")
    o.append("|---|---|---|")
    for a, b, c in screens.PROTO_NOT_IN_APP:
        o.append(f"| {cell(a)} | {cell(b)} | {cell(c)} |")
    o.append("\n### In the app but different from the prototypes\n")
    for x in screens.PROTO_DIFFERS:
        o.append(f"- {x}")
    o.append("\nAlready built and matching the prototypes: the brief journey (slots, open to apply, drop with settlement, one optional budget), Owner and Team table, offers with 48 hour expiry and final offers, platform-made invoices, check-and-pay with the changed-bank warning, CSV and reports, pause and cancel.\n")
    o.append("## Open questions and gaps\n")
    o.append("Answer by number. The full list across database, security and lifecycle is in docs/audit/OPEN-QUESTIONS.md.\n")
    for i, t, d in screens.DECISIONS:
        o.append(f"{i}. **{t}.** {d}")
    o.append("\nGaps that are not yet decisions: usage rights, revision limits, disputes and creator-initiated cancellation exist in no prototype and no code. They are defined as proposals in docs/flows/campaign-lifecycle.md.\n")
    return "\n".join(o)

if __name__ == "__main__":
    open(sys.argv[1], "w", encoding="utf-8").write(build())
    print("written", sys.argv[1])
