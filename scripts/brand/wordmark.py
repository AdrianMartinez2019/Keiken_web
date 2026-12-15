"""Rebuild the Keiken wordmark from geometry measured off the old trace (circle fits, ±0.4u).

Usage: python3 scripts/brand/wordmark.py src/assets/brand   (writes the white and black SVGs)
Replace with the designer's original vector file when it arrives."""
import math, sys
H = 182.2            # baseline (top is 0)
CY, R, r = 91.1, 91.1, 40.5   # k / e bowls
T = R - r            # stroke = 50.6
CUT = 1.4            # bowls end this far left of their centre (measured on every k and e)
f = lambda v: f"{v:.2f}".rstrip('0').rstrip('.')
P = lambda x, y: f"{f(x)} {f(y)}"

def k(x0, cx):
    cut = cx - CUT
    sx = x0 + T
    y_join_top = CY - math.sqrt(R*R - (cx - sx)**2)
    y_join_bot = CY + math.sqrt(R*R - (cx - sx)**2)
    yo = math.sqrt(R*R - CUT*CUT); yi = math.sqrt(r*r - CUT*CUT)
    return (f"M{P(x0,0)}H{f(sx)}V{f(y_join_top)}A{f(R)} {f(R)} 0 0 1 {P(cut, CY-yo)}"
            f"V{f(CY-yi)}A{f(r)} {f(r)} 0 0 0 {P(cut, CY+yi)}V{f(CY+yo)}"
            f"A{f(R)} {f(R)} 0 0 1 {P(sx, y_join_bot)}V{f(H)}H{f(x0)}Z")

def e(cx, bar_y=109.5, counter_y=72.4, rc=11):
    cut = cx - CUT
    yo = math.sqrt(R*R - CUT*CUT); yi = math.sqrt(r*r - CUT*CUT)
    xb = cx - math.sqrt(r*r - (bar_y - CY)**2)
    w = math.sqrt(r*r - (CY - counter_y)**2)
    bowl = (f"M{P(cx+R, CY)}A{f(R)} {f(R)} 0 1 0 {P(cut, CY+yo)}V{f(CY+yi)}"
            f"A{f(r)} {f(r)} 0 0 1 {P(xb, bar_y)}H{f(cx+R-rc)}A{f(rc)} {f(rc)} 0 0 0 {P(cx+R, bar_y-rc)}Z")
    counter = f"M{P(cx-w, counter_y)}A{f(r)} {f(r)} 0 0 1 {P(cx+w, counter_y)}Z"
    return bowl + counter

def rrect(x0, y0, x1, y1, rr):
    return (f"M{P(x0+rr,y0)}H{f(x1-rr)}A{f(rr)} {f(rr)} 0 0 1 {P(x1,y0+rr)}V{f(y1-rr)}A{f(rr)} {f(rr)} 0 0 1 {P(x1-rr,y1)}"
            f"H{f(x0+rr)}A{f(rr)} {f(rr)} 0 0 1 {P(x0,y1-rr)}V{f(y0+rr)}A{f(rr)} {f(rr)} 0 0 1 {P(x0+rr,y0)}Z")

def play(cx):
    # The rounded "play" key under the first e, with its triangle cut out.
    x0, x1, y0 = cx + 18.9, cx + R - 0.7, H - T + 0.3
    box = rrect(x0, y0, x1, H, 10)
    my = (y0 + H) / 2
    tri = f"M{P(cx+46.7, my-13.4)}L{P(cx+69, my)}L{P(cx+46.7, my+13.4)}Z"
    return box + tri

def n(ux0, cx, Rn=92.55, rn=41.3):
    cy = Rn
    return (f"M{P(ux0,H)}V{f(H-T)}H{f(cx-Rn)}V{f(cy)}A{f(Rn)} {f(Rn)} 0 0 1 {P(cx,0)}A{f(Rn)} {f(Rn)} 0 0 1 {P(cx+Rn,cy)}"
            f"V{f(H)}H{f(cx+rn)}V{f(cy)}A{f(rn)} {f(rn)} 0 0 0 {P(cx,cy-rn)}A{f(rn)} {f(rn)} 0 0 0 {P(cx-rn,cy)}V{f(H)}Z")

d = (k(0, 123.7) + e(240.9) + play(240.9) + f"M364.8 0H415.5V{f(H)}H364.8Z"
     + k(448.6, 570.75) + e(687.9) + n(714.4, 906.95))
for name, fill in [('white', '#FFFFFF'), ('black', '#050505')]:
    open(f"{sys.argv[1]}/keiken-wordmark-{name}.svg", 'w').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 182.2"><path fill="{fill}" fill-rule="evenodd" d="{d}"/></svg>\n')
print(len(d), 'chars')
