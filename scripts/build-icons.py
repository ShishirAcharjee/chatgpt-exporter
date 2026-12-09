#!/usr/bin/env python3
"""Builds extension/icons.js from the Lucide icon set (ISC license), which ChatGPT's widgets use.

  npm pack lucide-static && tar xzf lucide-static-*.tgz
  python3 scripts/build-icons.py package

Every shape becomes a path; "*" in front marks a filled shape. Shapes are joined with "|".
"""
import json, os, re, sys

def n(v):
    v = float(v)
    return str(int(v)) if v == int(v) else (("%.3f" % v).rstrip("0").rstrip("."))

def arcpath(cx, cy, rx, ry):
    return f"M{n(cx-rx)} {n(cy)}a{n(rx)} {n(ry)} 0 1 0 {n(2*rx)} 0a{n(rx)} {n(ry)} 0 1 0 {n(-2*rx)} 0"

def to_path(tag, a):
    f = lambda k, d=0: float(a.get(k, d))
    if tag == "path":
        return a["d"]
    if tag == "circle":
        return arcpath(f("cx"), f("cy"), f("r"), f("r"))
    if tag == "ellipse":
        return arcpath(f("cx"), f("cy"), f("rx"), f("ry"))
    if tag == "line":
        return f"M{n(f('x1'))} {n(f('y1'))}L{n(f('x2'))} {n(f('y2'))}"
    if tag in ("polyline", "polygon"):
        pts = re.findall(r"-?[\d.]+", a["points"])
        xy = [f"{n(pts[i])} {n(pts[i+1])}" for i in range(0, len(pts), 2)]
        return "M" + "L".join(xy) + ("z" if tag == "polygon" else "")
    if tag == "rect":
        x, y, w, h = f("x"), f("y"), f("width"), f("height")
        rx = a.get("rx", a.get("ry"))
        r = min(float(rx), w / 2, h / 2) if rx is not None else 0
        if not r:
            return f"M{n(x)} {n(y)}h{n(w)}v{n(h)}h{n(-w)}z"
        return (f"M{n(x+r)} {n(y)}h{n(w-2*r)}a{n(r)} {n(r)} 0 0 1 {n(r)} {n(r)}v{n(h-2*r)}"
                f"a{n(r)} {n(r)} 0 0 1 {n(-r)} {n(r)}h{n(-(w-2*r))}a{n(r)} {n(r)} 0 0 1 {n(-r)} {n(-r)}"
                f"v{n(-(h-2*r))}a{n(r)} {n(r)} 0 0 1 {n(r)} {n(-r)}z")
    raise ValueError(tag)

def encode(nodes):
    return "|".join(("*" if a.get("fill") == "currentColor" else "") + to_path(t, a) for t, a in nodes)

def parse_svg(text):
    return [(t, dict(re.findall(r'([\w-]+)="([^"]*)"', attrs)))
            for t, attrs in re.findall(r"<(path|circle|rect|line|polyline|polygon|ellipse)\b([^>]*)/?>", text)]

pkg = sys.argv[1]
nodes = json.load(open(os.path.join(pkg, "icon-nodes.json")))
icons = {name: encode(v) for name, v in sorted(nodes.items())}
by_shape = {}
for name, d in icons.items():
    by_shape.setdefault(d, name)
aliases = {}
for fn in sorted(os.listdir(os.path.join(pkg, "icons"))):
    name = fn[:-4]
    if not fn.endswith(".svg") or name in icons:
        continue
    d = encode(parse_svg(open(os.path.join(pkg, "icons", fn)).read()))
    if d in by_shape:
        aliases[name] = by_shape[d]
    else:
        icons[name] = d
version = json.load(open(os.path.join(pkg, "package.json")))["version"]
out = os.path.join(os.path.dirname(__file__), "..", "extension", "icons.js")
with open(out, "w") as fh:
    fh.write(f"// Lucide icons v{version} (ISC license, see vendor/LICENSE-lucide.txt), built by scripts/build-icons.py.\n")
    fh.write("window.CX_ICONS=" + json.dumps(icons, separators=(",", ":")) + ";\n")
    fh.write("window.CX_ICON_ALIASES=" + json.dumps(aliases, separators=(",", ":")) + ";\n")
print(f"{len(icons)} icons, {len(aliases)} aliases, {os.path.getsize(out)//1024} KB -> {out}")
