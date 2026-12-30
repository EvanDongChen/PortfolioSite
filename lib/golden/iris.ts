/**
 * The way into the golden channel, after the opening's first seconds: nested
 * four-point stars rush out of the switch, gold on black on zebra stripes,
 * into a blue night full of twinkles; then a star opens in the night onto the
 * page. `drawClose` and `drawOpen` each draw a frame of it, for pageTransition.
 */
import { CREAM, Ctx, GOLD, INK, TAU, YELLOW, clamp01, irisCover, irisPath, rng, sparkle } from './shapes';

const NIGHT = '#0c0a78';
const ZEBRA = 'zebra', CHECK = 'check';

/** Each star rushing out, by when it sets off (as a share of the sweep). */
const BANDS: [colour: string, start: number][] = [
  [INK, 0], [YELLOW, 0.05], [INK, 0.13], [CHECK, 0.19], [INK, 0.27], ['#e8112d', 0.32], [INK, 0.39], [ZEBRA, 0.43], [INK, 0.51], [GOLD, 0.55], [INK, 0.61], [NIGHT, 0.65],
];
/** The rims round the star that opens onto the page, each a multiple of its size. */
const RIMS: [number, string][] = [[2.5, INK], [2.1, YELLOW], [1.75, INK], [1.55, ZEBRA], [1.32, INK], [1.17, CREAM], [1.09, GOLD]];

export interface IrisView { w: number; h: number; x: number; y: number }

const reachOf = ({ w, h, x, y }: IrisView) => Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y));

const fillStar = (ctx: Ctx, v: IrisView, r: number, look: string) => {
  if (r <= 0) return;
  ctx.beginPath();
  irisPath(ctx, v.x, v.y, r);
  const patterned = look === ZEBRA || look === CHECK;
  ctx.fillStyle = patterned ? INK : look;
  ctx.fill();
  if (!patterned) return;
  // Pale wedges round the middle; for the check, swapped in rings.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = CREAM;
  const reach = reachOf(v) + 4, n = look === ZEBRA ? 40 : 16, step = TAU / n;
  const rings = look === ZEBRA ? 1 : 7;
  for (let q = 0; q < rings; q++) {
    const r0 = (reach * q) / rings, r1 = (reach * (q + 1)) / rings;
    ctx.beginPath();
    for (let i = q % 2; i < n; i += 2) {
      ctx.moveTo(v.x + Math.cos(i * step) * r0, v.y + Math.sin(i * step) * r0);
      ctx.arc(v.x, v.y, r1, i * step, (i + 1) * step);
      ctx.arc(v.x, v.y, r0, (i + 1) * step, i * step, true);
    }
    ctx.fill();
  }
  ctx.restore();
};

const twinkles = (ctx: Ctx, v: IrisView, t: number, alpha: number) => {
  const r = rng(11);
  const tints = ['#ffffff', '#ffffff', '#8fe9ff', '#ffb27a', '#ffffff'];
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 46; i++) {
    const x = r() * v.w, y = r() * v.h, size = 5 + r() ** 4 * 34, beat = Math.sin(t * (1.6 + r() * 2) + r() * 9);
    sparkle(ctx, x, y, size * (0.55 + 0.45 * beat), tints[i % tints.length]);
  }
  ctx.globalAlpha = 1;
};

export const drawClose = (ctx: Ctx, v: IrisView, p: number, t: number) => {
  ctx.clearRect(0, 0, v.w, v.h);
  const cover = irisCover(reachOf(v));
  for (const [look, start] of BANDS) {
    const k = clamp01((p - start) / 0.35);
    if (k > 0) fillStar(ctx, v, cover * k ** 2.2, look);
  }
  if (p >= 1) { ctx.fillStyle = NIGHT; ctx.fillRect(0, 0, v.w, v.h); }
  twinkles(ctx, v, t, clamp01((p - 0.86) / 0.14));
};

export const drawOpen = (ctx: Ctx, v: IrisView, p: number, t: number) => {
  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, v.w, v.h);
  twinkles(ctx, v, t, 1);
  const r = irisCover(reachOf(v)) * p ** 2.6 + 26 * clamp01(p * 6);
  for (const [share, look] of RIMS) fillStar(ctx, v, r * share, look);
  ctx.globalCompositeOperation = 'destination-out';
  fillStar(ctx, v, r, '#000');
  ctx.globalCompositeOperation = 'source-over';
};
