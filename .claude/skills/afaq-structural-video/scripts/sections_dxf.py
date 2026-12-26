"""Export the video's RC sections to DXF (mm) with ezdxf. Same values as template/sections.js.
usage: python3 sections_dxf.py out.dxf"""
import sys, math, ezdxf
from ezdxf.enums import TextEntityAlignment

doc = ezdxf.new("R2010", setup=True); doc.units = ezdxf.units.MM
for n, c in [("CONC", 8), ("BAR", 30), ("TIE", 2), ("DIM", 7), ("TEXT", 7), ("SOIL", 34), ("SPACER", 3)]:
    doc.layers.add(n, color=c)
msp = doc.modelspace()
ds = doc.dimstyles.get("EZDXF"); ds.dxf.dimtxt = 25; ds.dxf.dimasz = 18; ds.dxf.dimlfac = 1; ds.dxf.dimexe = 10; ds.dxf.dimexo = 10

def rect(x0, y0, x1, y1, layer="CONC", hatch=None):
    msp.add_lwpolyline([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], close=True, dxfattribs={"layer": layer})
    if hatch:
        h = msp.add_hatch(dxfattribs={"layer": layer}); h.set_pattern_fill(hatch, scale={"EARTH": 12, "AR-SAND": 0.6}.get(hatch, 0.5))
        h.paths.add_polyline_path([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], is_closed=True)
def bar(x, y, d=16): msp.add_circle((x, y), d / 2, dxfattribs={"layer": "BAR"}); h = msp.add_hatch(color=30, dxfattribs={"layer": "BAR"}); h.paths.add_edge_path().add_arc((x, y), d / 2, 0, 360)
def text(x, y, s, h=30): msp.add_text(s, height=h, dxfattribs={"layer": "TEXT", "style": "OpenSans"}).set_placement((x, y), align=TextEntityAlignment.MIDDLE_CENTER)
def dim(p1, p2, base, angle=0): msp.add_linear_dim(base=base, p1=p1, p2=p2, angle=angle, dimstyle="EZDXF", dxfattribs={"layer": "DIM"}).render()
def tie(cx, cy, hw, hh, r=20, hook=75):
    pts = []
    for (ax, ay, a0) in [(cx - hw + r, cy - hh + r, 180), (cx + hw - r, cy - hh + r, 270), (cx + hw - r, cy + hh - r, 0), (cx - hw + r, cy + hh - r, 90)]:
        for i in range(7): t = math.radians(a0 + 90 * i / 6); pts.append((ax + r * math.cos(t), ay + r * math.sin(t)))
    msp.add_lwpolyline(pts, close=True, dxfattribs={"layer": "TIE"})
    c = (cx - hw + r * 0.3, cy + hh - r * 0.3)
    for s in (0, 1):
        msp.add_line(c, (c[0] + hook * 0.707 + s * 12, c[1] - hook * 0.707 + s * 12), dxfattribs={"layer": "TIE"})

# Column A-A at origin: 300x300, 8Ø16, tie Ø10, cover 40
rect(-150, -150, 150, 150, hatch="AR-CONC"); tie(0, 0, 105, 105)
for x, y in [(89, 89), (-89, 89), (89, -89), (-89, -89), (0, 89), (0, -89), (89, 0), (-89, 0)]: bar(x, y)
dim((-150, -150), (150, -150), (0, -230)); dim((150, -150), (150, 150), (230, 0), 90)
text(0, 260, "COLUMN A-A  300x300  8T16  T10@100/200  cover 40")

# Beam B-B at x=900: 300x500, 3Ø16 bottom, 2Ø16 top, stirrup Ø10, cover 40
ox = 900
rect(ox - 150, 0, ox + 150, 500, hatch="AR-CONC"); tie(ox, 250, 105, 205)
for x in (-89, 0, 89): bar(ox + x, 61)
for x in (-89, 89): bar(ox + x, 439)
for x in (-80, 80): rect(ox + x - 20, 0, ox + x + 20, 40, layer="SPACER")
dim((ox - 150, 0), (ox + 150, 0), (ox, -80)); dim((ox - 150, 0), (ox - 150, 500), (ox - 230, 250), 90)
text(ox, 600, "BEAM B-B  300x500  3T16 B / 2T16 T  T10 stirrups  cover 40")

# Footing section at y=-1800: 1600x500 on 100 blinding, mesh Ø16@150 both ways, cover 75
oy = -1900
rect(-1050, oy - 330, 1050, oy, layer="SOIL", hatch="EARTH")
rect(-950, oy, 950, oy + 100, hatch="AR-SAND"); rect(-800, oy + 100, 800, oy + 600, hatch="AR-CONC")
rect(-150, oy + 600, 150, oy + 960, hatch="AR-CONC")
yb = oy + 183
msp.add_lwpolyline([(-725, yb + 200), (-725, yb), (725, yb), (725, yb + 200)], dxfattribs={"layer": "BAR", "const_width": 16})
for i in range(10): bar(-675 + i * 150, yb + 16)
for s in (-1, 1): msp.add_lwpolyline([(s * 369, oy + 215), (s * 89, oy + 215), (s * 89, oy + 960)], dxfattribs={"layer": "BAR", "const_width": 16})
dim((-800, oy + 600), (800, oy + 600), (0, oy + 1050)); dim((800, oy + 100), (800, oy + 175), (900, oy + 140), 90); dim((-800, oy + 100), (-800, oy + 600), (-900, oy + 350), 90)
text(0, oy - 420, "FOOTING  1600x1600x500  T16@150 B.W.  cover 75  blinding 100")

# Slab section at x=2200: 150 thick, meshes, chair
sx, sy = 2400, -300
rect(sx - 600, sy, sx + 600, sy + 150, hatch="AR-CONC")
for y in (sy + 33, sy + 117): msp.add_lwpolyline([(sx - 580, y), (sx + 580, y)], dxfattribs={"layer": "BAR", "const_width": 12})
for x in range(-500, 501, 200): bar(sx + x, sy + 49, 12)
for x in range(-400, 501, 200): bar(sx + x, sy + 101, 12)
for x in (-500, 100): msp.add_lwpolyline([(sx + x - 70, sy + 41), (sx + x - 40, sy + 41), (sx + x - 20, sy + 93), (sx + x + 20, sy + 93), (sx + x + 40, sy + 41), (sx + x + 70, sy + 41)], dxfattribs={"layer": "SPACER"})
dim((sx + 600, sy), (sx + 600, sy + 150), (sx + 700, sy + 75), 90)
text(sx, sy + 260, "SLAB  t=150  T12@200 B & T  chairs  cover 25")

out = sys.argv[1] if len(sys.argv) > 1 else "sections.dxf"
doc.saveas(out); print("saved", out)
