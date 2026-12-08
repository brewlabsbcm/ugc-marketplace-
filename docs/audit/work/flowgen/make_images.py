"""Render every flow diagram to SVG + PNG.
Usage: python -I make_images.py <out_dir>
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import flowdata, render_svg
from playwright.sync_api import sync_playwright

out = sys.argv[1]
os.makedirs(out, exist_ok=True)

items = []   # (name, svg, w, h)
for panel, fl in flowdata.FLOWS.items():
    for f in fl:
        svg, w, h = render_svg.chain_svg(f)
        items.append((f["id"], svg, w, h))

# cross panel, in parts of 5 steps
steps = [(i, l, t, s, n) for (i, l, t, s, n) in flowdata.CROSS]
parts = [(0, 5), (5, 10), (10, 15), (15, len(steps))]
for k, (a, b) in enumerate(parts, 1):
    chunk = list(steps[a:b])
    # the last arrow of a part leads into the next part: keep it but note continuation
    sid, ln, t, st, n = chunk[-1]
    if b < len(steps):
        chunk[-1] = (sid, ln, t, None, n)
    svg, w, h = render_svg.swim_svg(flowdata.LANES, chunk,
        f"Campaign from enquiry to closure, part {k} of {len(parts)}" +
        (f" (continues at step {steps[b][0]})" if b < len(steps) else " (end)"))
    items.append((f"X{k}", svg, w, h))
items.append(("legend", *render_svg.legend_svg()))

FONT_LINK = "<link href='https://fonts.googleapis.com/css2?family=Architects+Daughter&display=swap' rel='stylesheet'>"
with sync_playwright() as p:
    br = p.chromium.launch(channel="chrome")
    pg = br.new_page(device_scale_factor=2)
    for name, svg, w, h in items:
        open(os.path.join(out, name + ".svg"), "w", encoding="utf-8").write(svg)
        pg.set_viewport_size({"width": int(w), "height": int(h)})
        pg.set_content(f"<html><head>{FONT_LINK}<style>body{{margin:0;background:#fff}}</style></head><body>{svg}</body></html>",
                       wait_until="networkidle")
        pg.wait_for_timeout(150)
        pg.screenshot(path=os.path.join(out, name + ".png"), clip={"x": 0, "y": 0, "width": w, "height": h})
        print("ok", name, int(w), int(h))
    br.close()
