"""Awakenz key art: an in-game screenshot (world only, no HUD) graded, vignetted and titled, then cut to the sizes
the submission needs. Fonts are the HUD fonts in assets/fonts (OFL).

  python -I assets/source/keyart.py <screenshot.png>

Writes images/keyart.png and images/scene-thumbnail.png (1920x1080; Creator Hub asks for a 16:9 World thumbnail)
and images/cover.png (630x500, itch cover). The source screenshot must have the avatar's nametag outside the top 87% of the frame:
the bottom is cropped away so no account name ends up in the art.
"""
import os
import sys

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
FONTS = os.path.join(REPO, 'assets', 'fonts')
OUT = os.path.join(REPO, 'images')
W, H = 1920, 1080
CYAN = (34, 211, 238)
EMBER = (255, 138, 60)
WHITE = (242, 245, 247)
MUTED = (190, 192, 198)


def font(name, size, weight=None):
    f = ImageFont.truetype(os.path.join(FONTS, name), size)
    if weight:
        f.set_variation_by_axes([weight])
    return f


def text_center(draw, y, s, f, fill):
    w = draw.textlength(s, font=f)
    draw.text(((W - w) / 2, y), s, font=f, fill=fill)


def main(src):
    im = Image.open(src).convert('RGB')
    # Keep the top 87%: the avatar nametag sits at the bottom of the source frame.
    keep = int(im.height * 0.87)
    cw = int(keep * 16 / 9)
    x0 = (im.width - cw) // 2
    im = im.crop((x0, 0, x0 + cw, keep)).resize((W, H), Image.LANCZOS)

    # Grade: a touch more contrast and colour, a vignette, and a dark band at the bottom for the title.
    im = ImageEnhance.Contrast(im).enhance(1.15)
    im = ImageEnhance.Color(im).enhance(1.1)
    dark = Image.new('RGB', (W, H), (8, 6, 10))
    vign = Image.new('L', (W, H), 0)
    ImageDraw.Draw(vign).ellipse((-W * 0.25, -H * 0.35, W * 1.25, H * 1.25), fill=255)
    vign = vign.filter(ImageFilter.GaussianBlur(160)).point(lambda v: 90 + v * 165 // 255)
    im = Image.composite(im, dark, vign)
    band = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(band)
    for i in range(H):
        t = max(0.0, (i - H * 0.55) / (H * 0.45))
        d.line([(0, i), (W, i)], fill=int(215 * t ** 1.4))
    im = Image.composite(dark, im, band)

    # Title with a cyan glow (the HUD's aura), tagline in ember under it.
    title = 'AWAKENZ'
    ft = font('Cinzel-VF.ttf', 210, 800)
    fs = font('BarlowSemiCondensed-Medium.ttf', 46)
    fb = font('BarlowSemiCondensed-Bold.ttf', 30)
    ty = H - 360
    glow = Image.new('RGB', (W, H), (0, 0, 0))
    text_center(ImageDraw.Draw(glow), ty, title, ft, CYAN)
    glow = glow.filter(ImageFilter.GaussianBlur(28))
    im = Image.composite(glow, im, glow.convert('L').point(lambda v: min(255, v * 2)))
    d = ImageDraw.Draw(im)
    text_center(d, ty, title, ft, WHITE)
    text_center(d, ty + 232, 'AUGUR wakes. Climb it. Break it.', fs, EMBER)
    text_center(d, ty + 300, 'A one-fight boss battle in Decentraland', fb, MUTED)

    os.makedirs(OUT, exist_ok=True)
    im.save(os.path.join(OUT, 'keyart.png'), optimize=True)
    im.save(os.path.join(OUT, 'scene-thumbnail.png'), optimize=True)
    # itch cover 630x500: a centre crop that keeps the titan and the title.
    for name, (w, h) in (('cover.png', (630, 500)),):
        cw = int(H * w / h)
        x0 = (W - cw) // 2
        im.crop((x0, 0, x0 + cw, H)).resize((w, h), Image.LANCZOS).save(os.path.join(OUT, name), optimize=True)
    print('ok')


if __name__ == '__main__':
    main(sys.argv[1])
