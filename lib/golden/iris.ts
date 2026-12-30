/**
 * The way into the golden channel, after the opening's first seconds: nested
 * four-point stars rush out of the switch, gold on black on zebra stripes,
 * into a blue night full of twinkles; then a star opens in the night onto the
 * page. `makeIris` hands back the two halves, for pageTransition to play.
 *
 * It's painted inside out. Filling a star is slow and there are a dozen of
 * them, each the size of the screen; what's outside a star is four rounded
 * corners, which is quick (`outsideIris`). So the innermost colour goes down
 * first, then each band is laid round the star within it.
 */
import { CREAM, Ctx, GOLD, INK, TAU, YELLOW, clamp01, irisCover, outsideIris, rng, setDensity, sparkle } from './shapes';

const NIGHT = '#0c0a78';
const ZEBRA = 'zebra', CHECK = 'check';

/** Each star rushing out, by when it sets off (as a share of the sweep). */
const BANDS: [look: string, start: number][] = [
  [INK, 0], [YELLOW, 0.05], [INK, 0.13], [CHECK, 0.19], [INK, 0.27], ['#e8112d', 0.32], [INK, 0.39], [ZEBRA, 0.43], [INK, 0.51], [GOLD, 0.55], [INK, 0.61], [NIGHT, 0.65],
];
/** The rims round the star that opens onto the page, from the inside out, each a multiple of its size. */
const RIMS: [share: number, look: string][] = [[1.09, GOLD], [1.17, CREAM], [1.32, INK], [1.55, ZEBRA], [1.75, INK], [2.1, YELLOW], [2.5, INK]];

export interface IrisView { w: number; h: number; x: number; y: number }

const reachOf = ({ w, h, x, y }: IrisView) => Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y));

/** Black and cream wedges round the middle of a view; for the check, swapped in rings. Drawn once, to be painted with. */
const patterned = (ctx: Ctx, v: IrisView, look: string) => {
  const sheet = document.createElement('canvas');
  sheet.width = v.w;
  sheet.height = v.h;
  const g = sheet.getContext('2d') as Ctx;
  g.fillStyle = INK;
  g.fillRect(0, 0, v.w, v.h);
  g.fillStyle = CREAM;
  const reach = reachOf(v) + 4, n = look === ZEBRA ? 40 : 16, step = TAU / n;
  const rings = look === ZEBRA ? 1 : 7;
  for (let q = 0; q < rings; q++) {
    const r0 = (reach * q) / rings, r1 = (reach * (q + 1)) / rings;
    for (let i = q % 2; i < n; i += 2) {
      g.beginPath();
      g.arc(v.x, v.y, r1, i * step, (i + 1) * step);
      g.arc(v.x, v.y, r0, (i + 1) * step, i * step, true);
      g.fill();
    }
  }
  return ctx.createPattern(sheet, 'no-repeat') ?? INK;
};

/** Whether a point is inside a star of size `r` round the view's middle. */
const within = (v: IrisView, r: number, x: number, y: number) => {
  const dx = Math.abs(x - v.x), dy = Math.abs(y - v.y);
  return dx < r && dy < r && Math.hypot(r - dx, r - dy) > r;
};

/** The night's stars, leaving out any inside a star of size `hole`. */
const twinkles = (ctx: Ctx, v: IrisView, t: number, alpha: number, hole = 0) => {
  if (alpha <= 0) return;
  const r = rng(11);
  const tints = ['#ffffff', '#ffffff', '#8fe9ff', '#ffb27a', '#ffffff'];
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 46; i++) {
    const x = r() * v.w, y = r() * v.h, size = 5 + r() ** 4 * 34, beat = Math.sin(t * (1.6 + r() * 2) + r() * 9);
    if (!within(v, hole, x, y)) sparkle(ctx, x, y, size * (0.55 + 0.45 * beat), tints[i % tints.length]);
  }
  ctx.globalAlpha = 1;
};

/**
 * The iris over a canvas `density` pixels to a unit: `close` rushes out from
 * one spot and `open` opens at another, each drawing one frame, `p` of the way
 * through (0 to 1) and `t` seconds in.
 */
export const makeIris = (ctx: Ctx, density: number, from: IrisView, middle: IrisView) => {
  const cover = irisCover(reachOf(from)), openCover = irisCover(reachOf(middle));
  const sheets = new Map<string, string | CanvasPattern>();
  const paint = (v: IrisView, look: string) => {
    if (look !== ZEBRA && look !== CHECK) return look;
    const key = `${look} ${v.x} ${v.y}`;
    let sheet = sheets.get(key);
    if (!sheet) { sheet = patterned(ctx, v, look); sheets.set(key, sheet); }
    return sheet;
  };
  // Printed up front, not at the moment they're wanted.
  paint(from, CHECK);
  paint(from, ZEBRA);
  paint(middle, ZEBRA);
  const fill = () => ctx.fill();

  const close = (p: number, t: number) => {
    setDensity(density);
    ctx.clearRect(0, 0, from.w, from.h);
    const { x, y } = from;
    const sizes = BANDS.map(([, start]) => cover * clamp01((p - start) / 0.35) ** 2.2);
    let inner = sizes.length - 1;
    while (inner >= 0 && sizes[inner] <= 0) inner--;
    if (inner < 0) return;
    ctx.fillStyle = paint(from, BANDS[inner][0]);
    ctx.fillRect(x - sizes[inner], y - sizes[inner], sizes[inner] * 2, sizes[inner] * 2);
    // Outwards from there, as far as the first that already fills the screen.
    let i = inner;
    while (i > 0 && sizes[i] < cover) {
      i--;
      ctx.fillStyle = paint(from, BANDS[i][0]);
      outsideIris(ctx, x, y, sizes[i + 1], sizes[i] + 2, fill);
    }
    if (sizes[i] < cover) {
      ctx.globalCompositeOperation = 'destination-out';
      outsideIris(ctx, x, y, sizes[i], sizes[i] + 4, fill);
      ctx.globalCompositeOperation = 'source-over';
    }
    twinkles(ctx, from, t, clamp01((p - 0.86) / 0.14));
  };

  const open = (p: number, t: number) => {
    setDensity(density);
    ctx.clearRect(0, 0, middle.w, middle.h);
    const { x, y } = middle;
    const r = openCover * p ** 2.6 + 26 * clamp01(p * 6);
    let inside = 1;
    for (const [share, look] of RIMS) {
      if (r * inside >= openCover) return;
      ctx.fillStyle = paint(middle, look);
      outsideIris(ctx, x, y, r * inside, r * share + 2, fill);
      inside = share;
    }
    ctx.fillStyle = NIGHT;
    outsideIris(ctx, x, y, r * inside, openCover, fill);
    twinkles(ctx, middle, t, 1, r * inside);
  };

  return { close, open };
};
