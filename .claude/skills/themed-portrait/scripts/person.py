"""Make the front layer of a themed portrait: the person cut out, the tie
recoloured, and the light pulled toward the world's.

    python person.py --src image-originals/evan_portrait_base.png \
        --out public/images/portraits [--world reef,pond] [--check-tie]

Writes person-<world>.webp (960x960, transparent) per world in WORLDS.
--check-tie writes tie-check.png instead: the tie mask in magenta over the
framed photo, for fitting TIE_POLY to a new photo.

Needs: pip install "rembg[cpu]" pillow numpy (the first run downloads the
~1 GB birefnet-portrait model to ~/.rembg). The cutout is cached next to
--src as <name>.cut.png; delete it to redo the cut.
"""
import argparse
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# Per world: tie (dark ground, stripe), tint and amount for the grade, rim
# light colour and side (-1 lit from the left, 1 from the right), how much of
# the indoor yellow cast to cool away. Optional: gamma (>1 darkens, for night
# worlds), shade (a colour its shadows are lit with, and how much) and fade (how
# much of the foot melts away, where nothing stands in front of it). Keep these
# in step with the backdrops in lib/portraitScenes.ts.
# One with inks (black, colour, white, grey) is printed in just those instead of
# graded, like a poster, with a strip of the eyes beside it (eyes-<world>.webp).
WORLDS = {
    'reef':   dict(tie=('#12384b', '#ff7a5a'), tint='#7fd0e0', amt=0.22, rim='#9ff0ff', side=-1, cool=1.0),
    'pond':   dict(tie=('#24452e', '#ff8a6a'), tint='#bfe0a0', amt=0.15, rim='#e8ffd0', side=1, cool=0.6),
    'shrine': dict(tie=('#1c1830', '#e8452e'), tint='#b0a6c4', amt=0.30, rim='#ffb060', side=1, cool=0.4, gamma=1.12),
    'space':  dict(tie=('#241446', '#ff7a21'), tint='#a08ce8', amt=0.25, rim='#ff60e0', side=-1, cool=0.8),
    'sky':    dict(tie=('#1e3a6e', '#e0a42c'), tint='#d0def6', amt=0.18, rim='#fff6d8', side=1, cool=1.0),
    'hotpot': dict(tie=('#2a0604', '#ffcc6a'), tint='#ffa070', amt=0.20, rim='#ffcc6a', side=-1, cool=0.0),
    'golden': dict(tie=('#141210', '#ffe01e'), tint='#fff2c0', amt=0.10, rim='#ffffff', side=1, cool=0.9),
    'moon':   dict(tie=('#0a1a86', '#4fe6ff'), tint='#6fb4ff', amt=0.5, rim='#d6f8ff', side=1, cool=1.0, gamma=1.02, shade=('#0a34ff', 0.55), fade=0.26),
    # The full moon's dark hour, when its page turns green.
    'darkhour': dict(tie=('#0c3a24', '#d8f06a'), tint='#a8dc5a', amt=0.55, rim='#f0ffb0', side=1, cool=0.2, gamma=1.08, shade=('#0a6a34', 0.6), fade=0.26),
    'heist':  dict(tie=('#0c0c0c', '#e60012'), inks=('#09090a', '#e60012', '#ffffff', '#c4c4cb')),
}

# Framing, in the source photo's pixels: the x to centre on (between the face
# and the shoulders) and the zoom. The bottom edge stays on the frame's bottom.
CENTRE_X = 505
ZOOM = 1.12
# The tie, in the source photo's pixels (knot to the bottom edge). Generous is
# fine: only dark and pink pixels inside it are recoloured, not the white shirt.
TIE_POLY = [(458, 790), (552, 790), (566, 860), (606, 1138), (455, 1138), (470, 865)]
OUT_SIZE = 960


def hexc(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def cutout(src):
    cache = os.path.splitext(src)[0] + '.cut.png'
    if os.path.exists(cache):
        return Image.open(cache).convert('RGBA')
    from rembg import remove, new_session
    cut = remove(Image.open(src).convert('RGB'), session=new_session('birefnet-portrait'))
    cut.save(cache)
    return cut.convert('RGBA')


def frame(cut):
    """Square canvas the photo's width, person centred and zoomed, bottom kept."""
    W, H = cut.size
    ox, oy = W / 2 - CENTRE_X * ZOOM, W - H * ZOOM
    big = cut.resize((round(W * ZOOM), round(H * ZOOM)), Image.LANCZOS)
    out = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    out.alpha_composite(big, (round(ox), round(oy)))
    poly = [(x * ZOOM + ox, y * ZOOM + oy) for x, y in TIE_POLY]
    return out, poly


def tie_mask(size, poly):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).polygon(poly, fill=255)
    return np.asarray(m.filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32) / 255


def recolour_tie(img, poly, dark, stripe):
    a = np.asarray(img).astype(np.float32) / 255
    m = tie_mask(img.size, poly)
    rgb = a[..., :3]
    r, g = rgb[..., 0], rgb[..., 1]
    lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
    # This photo's tie is navy with pink and white stripes: pink -> stripe colour,
    # navy -> dark colour, white left alone. Adjust the two weights for another tie.
    pink = np.clip((r - g - 0.08) / 0.15, 0, 1) * np.clip((lum - 0.35) / 0.2, 0, 1)
    darkw = np.clip((0.52 - lum) / 0.2, 0, 1) * (1 - pink)
    d = np.array(dark, np.float32) / 255
    s = np.array(stripe, np.float32) / 255
    dk = d * np.clip(lum / 0.22, 0.2, 1.8)[..., None]   # keep the weave's shading
    pk = s * np.clip(lum / 0.72, 0.4, 1.3)[..., None]
    new = np.clip(rgb * (1 - darkw - pink)[..., None] + dk * darkw[..., None] + pk * pink[..., None], 0, 1)
    a[..., :3] = rgb * (1 - m[..., None]) + new * m[..., None]
    return Image.fromarray((a * 255).astype(np.uint8), 'RGBA')


def grade(img, tint, amount, gamma=1.0, cool=0.0):
    """Cool the indoor yellow cast and tint toward the world's light."""
    a = np.asarray(img).astype(np.float32) / 255
    rgb = a[..., :3] * np.array([1 - 0.04 * cool, 1.0, 1 + 0.06 * cool])
    t = np.array(tint, np.float32) / 255
    tinted = rgb * (0.55 + 0.45 * t) / max(0.55 + 0.45 * t.max(), 1e-3)
    rgb = np.clip(rgb * (1 - amount) + tinted * amount, 0, 1) ** gamma
    a[..., :3] = np.clip(rgb, 0, 1)
    return Image.fromarray((a * 255).astype(np.uint8), 'RGBA')


def shade(img, colour, amount):
    """Light the shadows with a colour, leaving the highlights alone."""
    a = np.asarray(img).astype(np.float32) / 255
    rgb = a[..., :3]
    lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
    k = (amount * np.clip(1 - lum, 0, 1) ** 1.6)[..., None]
    a[..., :3] = 1 - (1 - rgb) * (1 - np.array(colour, np.float32) / 255 * k)
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'RGBA')


def fade(img, share):
    """Melt the bottom of the picture away."""
    a = np.asarray(img).astype(np.float32)
    h = a.shape[0]
    t = np.clip((h - np.arange(h)) / (h * share), 0, 1)
    a[..., 3] *= (t * t * (3 - 2 * t))[:, None]
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def rim(img, colour, side, strength=0.55, width=10):
    """Soft light of the world's colour catching one edge of the person."""
    alpha = img.split()[3]
    shifted = alpha.transform(img.size, Image.AFFINE, (1, 0, -side * width, 0, 1, 0))
    edge = np.clip(np.asarray(alpha, np.float32) - np.asarray(shifted, np.float32), 0, 255)
    edge = np.asarray(Image.fromarray(edge.astype(np.uint8)).filter(ImageFilter.GaussianBlur(4)), np.float32) / 255
    a = np.asarray(img).astype(np.float32) / 255
    c = np.array(colour, np.float32) / 255
    k = (edge * strength)[..., None]
    a[..., :3] = a[..., :3] * (1 - k) + (1 - (1 - a[..., :3]) * (1 - c)) * k
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'RGBA')


def blurred(x, r):
    """A Gaussian blur of a 0-1 picture, kept finer than 8 bits: the print's tones are cut from it."""
    v = np.clip(x, 0, 1) * 65535
    hi = np.floor(v / 256)
    soft = lambda c: np.asarray(Image.fromarray(c.astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32)
    return (soft(hi) * 256 + soft(v - hi * 256)) / 65535


def screenprint(img, inks, k, pitch=9.5, tones=(0.27, 0.40, 0.62), edge=(7, 13)):
    """Print it in flat inks at `k` times its size: solid black, solid colour,
    halftone dots of colour (`pitch` source pixels apart) and white, split at
    `tones`. White cloth gets its folds in the grey. `edge` is how far a white
    then a black sticker edge reach past the person."""
    black, colour, white, grey = (np.array(hexc(c), np.float32) / 255 for c in inks)
    a = np.asarray(img.resize((round(img.width * k), round(img.height * k)), Image.BICUBIC)).astype(np.float32) / 255
    al = a[..., 3]
    lum = 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
    # Beyond the person, carry their own tones on, so the cut has no halo.
    lum = lum * al + (1 - al) * blurred(lum * al, 30 * k) / np.maximum(blurred(al, 30 * k), 0.05)
    base = blurred(lum, 50 * k)
    tone = 0.5 + (blurred(lum, 1.1 * k) - base) * 1.7 + (base - 0.45) * 0.85
    fold = 0.8 + (blurred(lum, 3.2 * k) - blurred(lum, 26 * k)) * 12
    cloth = np.clip((blurred(lum, 8 * k) - 0.66) / 0.1, 0, 1)
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]].astype(np.float32) * (np.sqrt(0.5) / (pitch * k) * 2 * np.pi)
    dots = (np.cos(xx + yy) + np.cos(yy - xx)) / 4 + 0.5
    out = np.ones(a.shape[:2] + (3,), np.float32) * white

    def lay(ink, where, soft):
        nonlocal out
        m = np.clip(where / soft + 0.5, 0, 1)[..., None]
        out = out * (1 - m) + ink * m

    t0, t1, t2 = tones
    lay(grey, (np.clip((t2 - fold) / (t2 - t1 + 0.1), 0, 1) * cloth - (1 - dots) * 0.96) - 0.02, 0.09)
    skin = np.where(cloth > 0.5, 1, tone)
    lay(colour, np.clip((t2 - skin) / (t2 - t1), 0, 1) - (1 - dots) * 0.96 - 0.02, 0.09)
    lay(colour, t1 - skin, 0.012)
    lay(black, t0 - np.where(cloth > 0.5, np.minimum(1, tone + 0.05), tone), 0.012)

    shape = np.clip((al - 0.5) / 0.25 + 0.5, 0, 1)
    if edge:
        full = Image.fromarray((shape * 255).astype(np.uint8))
        for reach, ink in zip(edge, (white, black)):
            # Grown by blurring and cutting low: rounder than a square dilation.
            grown = np.clip((blurred(np.asarray(full).astype(np.float32) / 255, reach * k * 0.62) - 0.055) / 0.02, 0, 1)
            m = shape[..., None]
            out = out * m + ink * (1 - m)
            shape = np.maximum(shape, grown)
    return Image.fromarray((np.dstack([np.clip(out, 0, 1), shape]) * 255).astype(np.uint8), 'RGBA')


# The eyes, in the source photo's pixels: the middle of the strip, its width and
# height, and how far the photo turns to level them.
EYES = dict(at=(566, 456), size=(330, 84), turn=10.5)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--world', default=','.join(WORLDS))
    ap.add_argument('--check-tie', action='store_true')
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)

    person, poly = frame(cutout(args.src))
    if args.check_tie:
        bg = Image.new('RGBA', person.size, (40, 40, 40, 255))
        bg.alpha_composite(person)
        over = Image.new('RGBA', person.size, (255, 0, 255, 0))
        ImageDraw.Draw(over).polygon(poly, fill=(255, 0, 255, 110))
        bg.alpha_composite(over)
        path = os.path.join(args.out, 'tie-check.png')
        bg.convert('RGB').save(path)
        print(path)
        return

    for name in args.world.split(','):
        o = WORLDS[name]
        p = recolour_tie(person, poly, hexc(o['tie'][0]), hexc(o['tie'][1]))
        if 'inks' in o:
            path = os.path.join(args.out, f'person-{name}.webp')
            screenprint(p, o['inks'], 1280 / p.width).save(path, quality=88, alpha_quality=90, method=6)
            (x, y), (w, h) = EYES['at'], EYES['size']
            eyes = cutout(args.src).rotate(EYES['turn'], Image.BICUBIC, center=(x, y)).crop((x - w // 2, y - h // 2, x + w // 2, y + h // 2))
            strip = os.path.join(args.out, f'eyes-{name}.webp')
            screenprint(eyes, o['inks'], 1600 / w, pitch=2.9, tones=(0.30, 0.42, 0.62), edge=None).save(strip, quality=84, method=6)
            print(path, strip)
            continue
        p = grade(p, hexc(o['tint']), o['amt'], o.get('gamma', 1.0), o['cool'])
        if 'shade' in o:
            p = shade(p, hexc(o['shade'][0]), o['shade'][1])
        p = rim(p, hexc(o['rim']), o['side'])
        if 'fade' in o:
            p = fade(p, o['fade'])
        path = os.path.join(args.out, f'person-{name}.webp')
        p.resize((OUT_SIZE, OUT_SIZE), Image.LANCZOS).save(path, quality=90, alpha_quality=100, method=6)
        print(path)


if __name__ == '__main__':
    main()
