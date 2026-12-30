/**
 * The golden channel's drawing kit: flat, hard-edged shapes on a 2D canvas, and
 * the easings they move with. No DOM beyond the context (and one cached tile).
 */
export type Ctx = CanvasRenderingContext2D;

export const INK = '#0d0b0a';
export const CREAM = '#fffbe8';
export const YELLOW = '#ffe62a';
export const GOLD = '#ffc400';

export const TAU = Math.PI * 2;
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const outExpo = (k: number) => (k >= 1 ? 1 : k <= 0 ? 0 : 1 - 2 ** (-10 * k));
export const inOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
/** Overshoots, then settles: how everything pops in. */
export const backOut = (k: number) => {
  if (k <= 0) return 0;
  if (k >= 1) return 1;
  const c = 2.1;
  return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2;
};
/** How far a thing that starts at `delay` has popped in by time `t`. */
export const pop = (t: number, delay: number, dur = 0.5) => backOut((t - delay) / dur);

export const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
};

export const disc = (ctx: Ctx, x: number, y: number, r: number, fill: string) => {
  if (r <= 0) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
};

export const ring = (ctx: Ctx, x: number, y: number, r: number, width: number, stroke: string) => {
  if (r <= 0) return;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
};

/** A bullseye: discs from the outside in, each a share of the radius. */
export type Bull = [share: number, colour: string][];
export const bull = (ctx: Ctx, x: number, y: number, r: number, spec: Bull) => {
  for (const [share, colour] of spec) disc(ctx, x, y, r * share, colour);
};

/**
 * The opening's iris is a four-point star whose sides are quarter circles, so
 * it opens onto everything. This is what's outside one, out to `reach` from its middle, a quarter at a
 * time: each is a square with its inside corner rounded off. That's convex, so
 * it's quick to fill or clip to; the star itself is anything but.
 */
export const outsideIris = (ctx: Ctx, x: number, y: number, r: number, reach: number, draw: () => void) => {
  const far = Math.max(reach, r);
  // Quarters meet on whole pixels, or the join would show as a hairline.
  x = Math.round(x * density) / density;
  y = Math.round(y * density) / density;
  for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(x + sx * r, y);
    ctx.lineTo(x + sx * far, y);
    ctx.lineTo(x + sx * far, y + sy * far);
    ctx.lineTo(x, y + sy * far);
    ctx.lineTo(x, y + sy * r);
    ctx.arcTo(x, y, x + sx * r, y, r);
    draw();
  }
};
/** How big an iris must be to cover everything within `reach` of its middle. */
export const irisCover = (reach: number) => reach / (Math.SQRT2 - 1) + 4;

/** A thin twinkle. */
export const sparkle = (ctx: Ctx, x: number, y: number, r: number, fill: string) => {
  if (r <= 0.4) return;
  const w = r * 0.72, k = 0.09;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + w * k, y - r * k, x + w, y);
  ctx.quadraticCurveTo(x + w * k, y + r * k, x, y + r);
  ctx.quadraticCurveTo(x - w * k, y + r * k, x - w, y);
  ctx.quadraticCurveTo(x - w * k, y - r * k, x, y - r);
  ctx.fill();
};

export const star5 = (ctx: Ctx, x: number, y: number, r: number, rot: number, fill: string) => {
  if (r <= 0) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / 5;
    const d = i % 2 ? r * 0.47 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.fill();
};

/** Runs `draw` with the origin at (x, y), turned and scaled. */
export const at = (ctx: Ctx, x: number, y: number, rot: number, scale: number, draw: () => void) => {
  if (scale <= 0.001) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  draw();
  ctx.restore();
};

/** Device pixels to a unit on the canvas being drawn, so stamps come out sharp. Set before painting. */
let density = 1;
export const setDensity = (d: number) => { density = d; };

const stamps = new Map<string, CanvasImageSource>();
/**
 * A curvy shape, drawn once (a unit across, within `reach` of the middle) and
 * then stamped as a picture. Filling curves afresh every frame is what costs
 * the GPU; turning and scaling a picture is next to nothing. `full` is the
 * radius it settles at, if it should be drawn at that size from the start.
 */
export const stamp = (ctx: Ctx, key: string, x: number, y: number, r: number, rot: number, reach: number, draw: (g: Ctx) => void, full = r) => {
  if (r <= 0.3) return;
  let half = 16;
  while (half < full * reach * density && half < 1024) half *= 2;
  const id = `${key}/${half}`;
  let picture = stamps.get(id);
  if (!picture) {
    const sheet = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(half * 2, half * 2);
    sheet.width = sheet.height = half * 2;
    const g = sheet.getContext('2d') as Ctx;
    g.translate(half, half);
    g.scale(half / reach, half / reach);
    draw(g);
    picture = 'transferToImageBitmap' in sheet ? sheet.transferToImageBitmap() : sheet;
    stamps.set(id, picture);
  }
  const d = r * reach;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.drawImage(picture, -d, -d, d * 2, d * 2);
  ctx.restore();
};

/** A round-petalled sixties daisy, solid or as loops of line. */
export const daisy = (to: Ctx, x: number, y: number, r: number, rot: number, petals: number, fill: string, middle?: string, line = 0) =>
  stamp(to, `daisy ${petals} ${fill} ${middle} ${line}`, x, y, r, rot, 1.1, ctx => {
    ctx.fillStyle = fill;
    ctx.strokeStyle = fill;
    ctx.lineWidth = line;
    for (let i = 0; i < petals; i++) {
      ctx.rotate(TAU / petals);
      ctx.beginPath();
      ctx.moveTo(0, -0.12);
      ctx.bezierCurveTo(0.12, -0.4, 0.34, -0.72, 0.2, -0.92);
      ctx.bezierCurveTo(0.12, -1.04, -0.12, -1.04, -0.2, -0.92);
      ctx.bezierCurveTo(-0.34, -0.72, -0.12, -0.4, 0, -0.12);
      if (line) ctx.stroke(); else ctx.fill();
    }
    if (middle) disc(ctx, 0, 0, 0.22, middle);
  });

/** A cherry blossom: five notched petals and its stamens. */
export const blossom = (to: Ctx, x: number, y: number, r: number, rot: number, fill: string, detail: string) =>
  stamp(to, `blossom ${fill} ${detail}`, x, y, r, rot, 1.06, ctx => {
    for (let i = 0; i < 5; i++) {
      ctx.rotate(TAU / 5);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, -0.06);
      ctx.bezierCurveTo(0.5, -0.3, 0.46, -0.86, 0.16, -1);
      ctx.lineTo(0, -0.82);
      ctx.lineTo(-0.16, -1);
      ctx.bezierCurveTo(-0.46, -0.86, -0.5, -0.3, 0, -0.06);
      ctx.fill();
      ctx.fillStyle = detail;
      ctx.fillRect(-0.02, -0.5, 0.04, 0.36);
      disc(ctx, 0, -0.52, 0.065, detail);
    }
  });

/** A four-leaf clover, each leaf a heart nested in a darker one. */
export const clover = (to: Ctx, x: number, y: number, r: number, rot: number, dark: string, light: string, heart?: string) =>
  stamp(to, `clover ${dark} ${light} ${heart}`, x, y, r, rot, 1, ctx => {
    const leaves = (s: number, fill: string) => {
      ctx.fillStyle = fill;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(-0.24, -0.56, 0.32 * s, 0, TAU);
        ctx.arc(0.24, -0.56, 0.32 * s, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-0.24 - 0.3 * s, -0.5);
        ctx.lineTo(0.24 + 0.3 * s, -0.5);
        ctx.lineTo(0, 0.04);
        ctx.fill();
        ctx.rotate(Math.PI / 2);
      }
    };
    leaves(1, dark);
    leaves(0.62, light);
    if (heart) disc(ctx, 0, 0, 0.13, heart);
  });

const heartPath = (ctx: Ctx, r: number) => {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.9);
  ctx.bezierCurveTo(-r * 1.5, -r * 0.15, -r * 0.75, -r * 1.15, 0, -r * 0.42);
  ctx.bezierCurveTo(r * 0.75, -r * 1.15, r * 1.5, -r * 0.15, 0, r * 0.9);
  ctx.closePath();
};

/** A heart, with another inside it if given a second colour. */
export const heart = (to: Ctx, x: number, y: number, r: number, rot: number, fill: string, inner?: string) =>
  stamp(to, `heart ${fill} ${inner}`, x, y, r, rot, 1.15, ctx => {
    heartPath(ctx, 1);
    ctx.fillStyle = fill;
    ctx.fill();
    if (!inner) return;
    heartPath(ctx, 0.55);
    ctx.fillStyle = inner;
    ctx.fill();
  });

/** A dashed line, running: a row of slivers, since dashing a path is slow. */
export const dashes = (ctx: Ctx, x0: number, y0: number, x1: number, y1: number, width: number, on: number, off: number, run: number, fill: string) => {
  const len = Math.hypot(x1 - x0, y1 - y0), step = on + off;
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
  ctx.fillStyle = fill;
  for (let d = (run % step) - step; d < len; d += step) ctx.fillRect(d, -width / 2, on, width);
  ctx.restore();
};

export const hexPath = (ctx: Ctx, r: number) => {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) ctx.lineTo(Math.cos((i * TAU) / 6) * r, Math.sin((i * TAU) / 6) * r);
  ctx.closePath();
};

export const gear = (ctx: Ctx, x: number, y: number, r: number, teeth: number, rot: number, fill: string, bore = 0.62) => {
  if (r <= 0) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  const step = TAU / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = rot + i * step;
    for (const [da, d] of [[-0.3, 0.84], [-0.2, 1], [0.2, 1], [0.3, 0.84]] as const) {
      ctx.lineTo(x + Math.cos(a + da * step) * r * d, y + Math.sin(a + da * step) * r * d);
    }
  }
  ctx.closePath();
  ctx.moveTo(x + r * bore, y);
  ctx.arc(x, y, r * bore, 0, TAU, true);
  ctx.fill('evenodd');
};

export const poly = (ctx: Ctx, fill: string, ...points: number[]) => {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
};

/** One end of a beam: where its top edge is, and how tall it is there. */
export interface End { x: number; y: number; size: number }

// Wide gold bands hold a beam together; the thin ones between them ('') keep changing.
const STRIPES: [weight: number, colour: string][] = [
  [0.5, ''], [0.35, ''], [0.7, '#ffffff'], [0.4, ''], [2, GOLD], [0.45, ''], [0.6, ''], [0.3, '#ffffff'],
  [1.3, GOLD], [0.5, ''], [0.8, ''], [0.35, ''], [0.6, '#ffffff'], [1.5, GOLD], [0.4, ''], [0.55, ''], [0.5, ''],
];
const STRIPE_SUM = STRIPES.reduce((s, [w]) => s + w, 0);
const FLASH = ['#ff2fd0', '#18c6ff', '#ff6a13', '#ffb3e4', '#00b98a', '#ffffff', '#5b1ee0', '#a4ec1c', '#e8112d', '#b9f2ff'];

/**
 * A fan of rainbow stripes from one end to the other. `grow` (0 to 1) shoots it
 * out from its first end with a ragged front, and every so often a new colour
 * runs down one of its thin stripes.
 */
export const beam = (ctx: Ctx, a: End, b: End, t: number, grow = 1, seed = 0, flash: string[] = FLASH, gold = GOLD) => {
  if (grow <= 0) return;
  let u = 0;
  /** One stripe, from `k0` of the way along to `k1`. */
  const band = (u0: number, u1: number, k0: number, k1: number, colour: string) => {
    const x0 = lerp(a.x, b.x, k0), top0 = lerp(a.y, b.y, k0), size0 = lerp(a.size, b.size, k0);
    const x1 = lerp(a.x, b.x, k1), top1 = lerp(a.y, b.y, k1), size1 = lerp(a.size, b.size, k1);
    ctx.fillStyle = colour;
    ctx.beginPath();
    // A hair of overlap, so no seam of the background shows between stripes.
    ctx.moveTo(x0, top0 + size0 * u0 - 0.4);
    ctx.lineTo(x1, top1 + size1 * u0 - 0.4);
    ctx.lineTo(x1, top1 + size1 * u1 + 0.4);
    ctx.lineTo(x0, top0 + size0 * u1 + 0.4);
    ctx.fill();
  };
  for (let i = 0; i < STRIPES.length; i++) {
    const [weight, fixed] = STRIPES[i];
    const u0 = u, u1 = u + weight / STRIPE_SUM;
    u = u1;
    const lead = ((i * 7 + seed) % 11) / 11;
    const k = grow >= 1 ? 1 : outExpo(clamp01(grow * 1.5 - lead * 0.5));
    if (k <= 0) continue;
    if (fixed) { band(u0, u1, 0, k, fixed === GOLD ? gold : fixed); continue; }
    const phase = t * 0.55 + ((i * 5 + seed * 3) % 13) / 13;
    const turn = Math.floor(phase), run = inOut(clamp01((phase - turn) / 0.4));
    const colour = (n: number) => flash[(((i * 3 + n * 7 + seed) % flash.length) + flash.length) % flash.length];
    // Side by side, never one over the other: the old colour would fringe the new.
    if (run < 1) band(u0, u1, k * run, k, colour(turn));
    if (run > 0) band(u0, u1, 0, k * run, colour(turn + 1));
  }
};

let tooth: HTMLCanvasElement | OffscreenCanvas | null = null;
/** A tile of houndstooth check, white on whatever is under it. */
export const houndstooth = () => {
  if (tooth) return tooth;
  const s = 40;
  tooth = document.createElement('canvas');
  tooth.width = tooth.height = s;
  const g = tooth.getContext('2d') as Ctx;
  g.fillStyle = '#fff';
  const h = s / 2, q = s / 4;
  g.fillRect(0, 0, h, h);
  for (const [ox, oy] of [[0, 0], [-s, 0], [0, -s], [s, 0], [0, s]]) {
    poly(g, '#fff', ox + h, oy, ox + h + q, oy, ox + h, oy + q);
    poly(g, '#fff', ox + s, oy, ox + s, oy + q, ox + h + q, oy + h, ox + h, oy + h);
    poly(g, '#fff', ox, oy + h, ox + q, oy + h, ox, oy + h + q);
    poly(g, '#fff', ox + h, oy + h, ox + h, oy + h + q, ox + q, oy + s, ox, oy + s);
  }
  return tooth;
};
