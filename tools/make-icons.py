"""Génère les icônes PNG/ICO de SoraXIV à partir du même dessin que public/assets/icon.svg.

Usage (depuis la racine du projet) :  python tools/make-icons.py
Nécessite Pillow (pip install pillow). Le dessin est fait en grand (1024 px) puis réduit,
pour des bords nets à toutes les tailles.

Si vous modifiez le dessin, modifiez aussi public/assets/icon.svg (même repère 64 × 64).
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
S = 1024           # taille de travail
K = S / 64         # le dessin est décrit dans un repère 64 × 64, comme le SVG


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def lerp(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def gradient(stops, diagonal, box=None):
    """Image S × S remplie d'un dégradé (vertical, ou diagonal haut-gauche → bas-droite).
    box = (x0, y0, x1, y1) en repère 64 : le dégradé s'étend sur cette zone seulement,
    comme un dégradé SVG appliqué à la boîte englobante de la forme."""
    if box:
        x0, y0, x1, y1 = (round(v * K) for v in box)
        part = gradient(stops, diagonal).resize((x1 - x0, y1 - y0))
        full = Image.new("RGB", (S, S))
        full.paste(part, (x0, y0))
        return full
    stops = [(o, hex_rgb(c)) for o, c in stops]
    ramp = []
    for i in range(256):
        t = i / 255
        for (o0, c0), (o1, c1) in zip(stops, stops[1:]):
            if o0 <= t <= o1:
                ramp.append(lerp(c0, c1, (t - o0) / (o1 - o0) if o1 > o0 else 0))
                break
    if diagonal:
        x = Image.linear_gradient("L").resize((S, S))
        mask = ImageChops.add(x, x.rotate(90), scale=2)   # (x + y) / 2
    else:
        mask = Image.linear_gradient("L").resize((S, S))
    lut = [c[0] for c in ramp] + [c[1] for c in ramp] + [c[2] for c in ramp]
    return Image.merge("RGB", (mask, mask, mask)).point(lut)


def pts(*xy):
    return [(x * K, y * K) for x, y in zip(xy[::2], xy[1::2])]


def draw_icon():
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))

    # Fond : carré arrondi, dégradé bleu nuit, bordure dorée
    box = [1.5 * K, 1.5 * K, 62.5 * K, 62.5 * K]
    bg_mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(bg_mask).rounded_rectangle(box, radius=14 * K, fill=255)
    img.paste(gradient([(0, "#1c3260"), (1, "#0a1020")], diagonal=False), mask=bg_mask)
    ImageDraw.Draw(img).rounded_rectangle(box, radius=14 * K, outline=hex_rgb("#d9b665"), width=round(3 * K))

    # Cristal : losange en dégradé, facette gauche éclaircie, arête horizontale
    crystal = pts(32, 8, 49, 29, 32, 56, 15, 29)
    cr_mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(cr_mask).polygon(crystal, fill=255)
    img.paste(gradient([(0, "#bff3ff"), (.5, "#4fb6e8"), (1, "#1d4f8f")], diagonal=True, box=(15, 8, 49, 56)), mask=cr_mask)

    overlay = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.polygon(pts(32, 8, 32, 56, 15, 29), fill=(255, 255, 255, round(.22 * 255)))
    od.line(pts(15, 29, 49, 29), fill=(255, 255, 255, round(.45 * 255)), width=round(1.5 * K))
    # L'arête reste à l'intérieur du cristal (équivalent du clip-path du SVG)
    overlay.putalpha(ImageChops.multiply(overlay.getchannel("A"), cr_mask))
    return Image.alpha_composite(img, overlay)


def main():
    icon = draw_icon()
    sized = lambda n: icon.resize((n, n), Image.LANCZOS)

    sized(180).save(PUBLIC / "apple-touch-icon.png", optimize=True)
    sized(192).save(PUBLIC / "assets" / "icon-192.png", optimize=True)
    sized(512).save(PUBLIC / "assets" / "icon-512.png", optimize=True)
    sized(256).save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    print("Icônes générées : favicon.ico, apple-touch-icon.png, assets/icon-192.png, assets/icon-512.png")


if __name__ == "__main__":
    main()
