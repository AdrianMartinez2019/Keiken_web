"""
Team portraits → the Keiken "aperture" card look (see src/pages/Team.tsx).

Inputs (git-ignored masters, already downscaled to <=1600px wide):
  <work>/<slug>.png      original photo
  <work>/<slug>-cut.png  same photo with the subject's alpha (macOS Vision cut-out)
  <work>/faces.txt       "<slug> x y w h" face box per photo
Outputs, public/team/<slug>-{inner,cut}-{800,480}.webp:
  inner  photo tinted in the member's colour, person in full colour on top
         (shown inside the blades)
  cut    the person alone, transparent (shown above the blades, faded at the chest)
Every portrait is framed the same way: face height = FACE of the square tile, face top at TOP.
"""
import sys
from PIL import Image, ImageChops, ImageFilter

work = sys.argv[1]
FACE, TOP = 0.26, 0.2
COLORS = {'adrian': '#5331FE', 'adam': '#F8A01B', 'maciej': '#F38590', 'olga': '#AB8DBF'}
faces = {l.split()[0]: list(map(int, l.split()[1:])) for l in open(f'{work}/faces.txt') if l.strip()}

def hex_rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

def duotone(img, color):
    """Luminance mapped from a deep shade of `color` to a pale one (the card's tinted backdrop)."""
    c = hex_rgb(color)
    dark = tuple(round(v * 0.72) for v in c)
    light = tuple(round(v + (255 - v) * 0.42) for v in c)
    lum = img.convert('L').point(lambda v: min(255, max(0, round((v - 60) * 1.6))))
    return Image.merge('RGB', [lum.point(lambda v, d=d, l=l: round(d + (l - d) * v / 255)) for d, l in zip(dark, light)])

def despill(cut):
    """Pull the blue studio backdrop out of soft edges: blue capped at max(red, green) near the edge."""
    r, g, b, a = cut.split()
    edge = ImageChops.subtract(a.filter(ImageFilter.MaxFilter(1)), a.filter(ImageFilter.MinFilter(9)))
    edge = edge.point(lambda v: 255 if v > 0 else 0)
    capped = ImageChops.darker(b, ImageChops.lighter(r, g))
    return Image.merge('RGBA', (r, g, Image.composite(capped, b, edge), a))

def crop_tile(img, box, fill):
    canvas = Image.new(img.mode, (box[2] - box[0], box[3] - box[1]), fill)
    canvas.paste(img, (-box[0], -box[1]))
    return canvas

for slug, color in COLORS.items():
    photo = Image.open(f'{work}/{slug}.png').convert('RGB')
    cut = despill(Image.open(f'{work}/{slug}-cut.png').convert('RGBA'))
    fx, fy, fw, fh = faces[slug]
    T = round(fh / FACE)
    x0 = round(fx + fw / 2 - T / 2)
    y0 = round(fy - TOP * T)
    box = (x0, y0, x0 + T, y0 + T)
    # Off-canvas parts of the backdrop: stretch the photo's edge colour (only ever at the rim).
    tinted = crop_tile(duotone(photo, color), box, duotone(photo, color).getpixel((0, 0)))
    person = crop_tile(cut, box, (0, 0, 0, 0))
    inner = tinted.convert('RGBA')
    inner.alpha_composite(person)
    for size in (800, 480):
        inner.convert('RGB').resize((size, size), Image.LANCZOS).save(f'public/team/{slug}-inner-{size}.webp', quality=78, method=6)
        person.resize((size, size), Image.LANCZOS).save(f'public/team/{slug}-cut-{size}.webp', quality=80, method=6)
    print(slug, 'tile', T, 'px from source', 'upscaled' if T < 800 else '')
