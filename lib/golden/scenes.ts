/**
 * The golden channel's scenes: flat, loud sets in one jewel colour each, after
 * the way an anime opening introduces its cast. Rings pop in behind whatever is
 * on show, a fan of rainbow stripes shoots across the floor, and each look
 * scatters motifs of its own. `paintScene` draws one frame of one look.
 */
import {
  CREAM, Ctx, GOLD, INK, YELLOW, Bull, TAU,
  at, backOut, beam, blossom, bull, clamp01, clover, daisy, dashes, disc, gear, heart, hexPath, houndstooth, inOut,
  irisCover, lerp, outExpo, outsideIris, poly, pop, ring, rng, sparkle, stamp, star5,
} from './shapes';

export type LookName = 'title' | 'black' | 'orange' | 'green' | 'red' | 'purple' | 'pink' | 'blue' | 'yellow' | 'night';

export interface Look {
  bg: string;
  /** The look's own colour, for lettering: bright enough to sit on black. */
  accent: string;
  /** A second colour, for rings and chips. */
  second: string;
  /** Which way the stripes run: up to the right, or down. */
  slope: 'up' | 'down';
}

export const LOOKS: Record<LookName, Look> = {
  title: { bg: YELLOW, accent: '#ffb400', second: '#e8112d', slope: 'up' },
  black: { bg: '#0b0b0d', accent: '#ffe62a', second: '#ffffff', slope: 'down' },
  orange: { bg: '#ff6a00', accent: '#ff8a1c', second: '#2cb9ff', slope: 'up' },
  green: { bg: '#8fe000', accent: '#5fd12a', second: '#ffd21c', slope: 'down' },
  red: { bg: '#f5170b', accent: '#ff4a3a', second: '#ffd21c', slope: 'up' },
  purple: { bg: '#5a16d6', accent: '#b98aff', second: '#ffe62a', slope: 'down' },
  pink: { bg: '#ff4ff0', accent: '#ff86ee', second: '#c6ff2e', slope: 'up' },
  blue: { bg: '#0a3cff', accent: '#6db4ff', second: '#19e3f2', slope: 'up' },
  yellow: { bg: YELLOW, accent: '#ffd21c', second: '#1b49ff', slope: 'down' },
  night: { bg: '#050308', accent: '#ffe62a', second: '#ff5a14', slope: 'up' },
};

export interface Env {
  w: number;
  h: number;
  /** Seconds since this look came on. */
  t: number;
  /** What the rings gather behind, and how big it is. */
  ax: number;
  ay: number;
  ar: number;
  /** The pointer, -1 to 1 each way, eased. */
  px: number;
  py: number;
  /** Whether rings pop in behind the anchor. */
  rings: boolean;
  /** Drop the finishing touches. */
  lean: boolean;
}

type Paint = (ctx: Ctx, e: Env) => void;

// --- shared furniture ---------------------------------------------------------

/** Pylons of concentric frames with wires strung between them, in a tint of the background. */
const pylons = (ctx: Ctx, e: Env, tint: string, alpha = 0.4) => {
  const { w, h, t } = e;
  ctx.save();
  ctx.globalAlpha = alpha * clamp01(t * 2);
  ctx.strokeStyle = tint;
  ctx.lineWidth = 1.5;
  const x = w * 0.1 + e.px * 8, y = h * 0.16 + e.py * 6, s = Math.min(w, h) * 0.17;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    ctx.moveTo(x - w, y + h * 0.05 + i * 9 - h * 0.18);
    ctx.lineTo(x + w * 1.4, y + h * 0.28 + i * 26 - h * 0.12);
  }
  ctx.stroke();
  ctx.lineWidth = s * 0.05;
  for (let i = 1; i <= 5; i++) {
    const r = (i / 5) * s * (0.94 + 0.06 * Math.sin(t * 1.4 - i));
    ctx.beginPath();
    ctx.moveTo(x - r * 1.05, y - r * 0.72);
    ctx.lineTo(x + r * 1.1, y - r * 0.6);
    ctx.lineTo(x + r, y + r * 0.78);
    ctx.lineTo(x - r * 1.15, y + r * 0.66);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.fillStyle = tint;
  ctx.fillRect(x - s * 1.12, y - s * 1.2, s * 0.06, s * 2.6);
  ctx.restore();
};

const twinkles = (ctx: Ctx, e: Env, colours: string[], count: number, seed = 5) => {
  const r = rng(seed);
  const n = e.lean ? count >> 1 : count;
  for (let i = 0; i < n; i++) {
    const x = r() * e.w, y = r() * e.h, big = 5 + r() ** 3 * 20, rate = 0.5 + r() * 0.7, off = r() * 10;
    const beat = Math.sin((e.t * rate + off) * 2.2);
    const k = clamp01(beat * 1.4) * clamp01((e.t - r() * 0.8) * 4);
    sparkle(ctx, x + e.px * big * 0.5, y + e.py * big * 0.4, big * k, colours[i % colours.length]);
  }
};

/** The stripes across the floor, wide at one side. */
const floor = (ctx: Ctx, e: Env, slope: 'up' | 'down', seed = 0) => {
  const { w, h, t } = e;
  const grow = clamp01((t - 0.05) / 0.75);
  const low = { y: h * 0.86, size: h * 0.13 }, high = { y: h * (w < 700 ? 0.62 : 0.4), size: h * (w < 700 ? 0.2 : 0.36) };
  const [l, r] = slope === 'up' ? [low, high] : [high, low];
  beam(ctx, { x: -4, ...l }, { x: w + 4, ...r }, t, grow, seed);
};

/** Rings behind the anchor: a main bullseye, then smaller ones popping out round it. */
const cluster = (ctx: Ctx, e: Env, main: Bull, small: { dx: number; dy: number; r: number; spec: Bull | string }[]) => {
  if (!e.rings) return;
  const { t, ax, ay, ar } = e;
  // Behind the main one first, so it overlaps them.
  small.forEach((s, i) => {
    const k = pop(t, 0.28 + i * 0.07, 0.45);
    if (k <= 0) return;
    const x = ax + s.dx * ar * lerp(0.7, 1, Math.min(1, k)) + e.px * 10 * s.r * 3;
    const y = ay + s.dy * ar * lerp(0.7, 1, Math.min(1, k)) + e.py * 8 * s.r * 3;
    const r = s.r * ar * k * (1 + 0.035 * Math.sin(t * 2.1 + i * 1.7));
    if (typeof s.spec === 'string') {
      // An open one, its rings travelling outwards.
      const run = (t * 0.35 + i * 0.3) % 1;
      for (let q = 0; q < 3; q++) {
        const share = (q + run) / 3;
        ring(ctx, x, y, r * share, r * 0.075 * (0.5 + share), s.spec);
      }
      ring(ctx, x, y, r, r * 0.05, s.spec);
      disc(ctx, x, y, r * 0.16, s.spec);
    } else bull(ctx, x, y, r, s.spec);
  });
  bull(ctx, ax + e.px * 5, ay + e.py * 4, ar * pop(t, 0.12, 0.5) * (1 + 0.012 * Math.sin(t * 1.8)), main);
};

// --- the looks ------------------------------------------------------------------

/** Where the title's shooting stars end up, from the anchor in shares of the page, and their colours. */
const SHOOTERS = [
  { x: 0.98, y: 0.1, r: 40, c: '#44c0a4' }, { x: 0.79, y: 0.95, r: 38, c: '#e83be8' }, { x: 0.36, y: 0.12, r: 34, c: '#ff9a00' },
  { x: 0.97, y: 0.66, r: 36, c: '#2ae65c' }, { x: 0.05, y: 0.4, r: 34, c: '#43dd72' },
];
const LOOSE_STARS = [
  { x: 0.5, y: 0.07, r: 30, c: '#38d2f4' }, { x: 0.93, y: 0.42, r: 44, c: '#e052a8' }, { x: 0.04, y: 0.9, r: 38, c: '#2ae2ea' },
  { x: 0.88, y: 0.9, r: 34, c: '#5674ec' }, { x: 0.6, y: 0.93, r: 30, c: '#8caf2e' }, { x: 0.02, y: 0.16, r: 26, c: '#ff7a1a' },
];
const ARCH: [number, string][] = [
  [1, '#8c1030'], [0.973, '#bd200f'], [0.946, '#9468a8'], [0.93, '#06a33c'], [0.912, '#ffffff'], [0.89, '#f5a000'], [0.873, '#8cc0e8'],
];

const title: Paint = (ctx, e) => {
  const { w, h, t, ax, ay } = e;
  const px = e.px, py = e.py;
  const big = Math.max(h * 0.76, Math.min(w * 0.52, h * 0.95));
  // The great rainbow ring, each band sweeping round after the last.
  ARCH.forEach(([share, colour], i) => {
    const next = ARCH[i + 1]?.[0] ?? 0.858;
    const k = inOut(clamp01((t - 0.05 - i * 0.05) / 0.85));
    if (k <= 0) return;
    const from = -Math.PI * 0.62 + i * 0.12;
    ctx.strokeStyle = colour;
    ctx.lineWidth = big * (share - next) + 1;
    ctx.beginPath();
    ctx.arc(ax + px * 4, ay + py * 3, big * ((share + next) / 2), from, from + TAU * k);
    ctx.stroke();
  });
  const rings: [number, number, number, string, number][] = [
    [0.44, 0.03, 0.09, '#45b6ea', 0.16], [0.4, 0.86, 0.12, '#f58096', 0.13], [0.98, 0.8, 0.1, '#8caa30', 0.1],
    [0.015, 0.98, 0.13, '#b81a10', 0.09], [0.57, 0.9, 0.12, '#f7a622', 0.1], [0.955, 0.24, 0.07, '#fb6fe0', 0.1], [0.24, 0.05, 0.08, '#ffffff', 0.13],
  ];
  rings.forEach(([x, y, s, colour, line], i) => {
    const r = Math.min(w, h * 1.5) * s * pop(t, 0.35 + i * 0.06) * (1 + 0.03 * Math.sin(t * 1.7 + i));
    const cx = x * w + px * 9, cy = y * h + py * 7;
    ring(ctx, cx, cy, r, r * line * 1.4, colour);
    ring(ctx, cx, cy, r * (0.62 + 0.05 * Math.sin(t * 1.7 + i * 2)), r * line * 0.7, colour);
    disc(ctx, cx, cy, r * 0.24, colour);
  });

  // Beams out from behind the portrait.
  const grow = (d: number) => clamp01((t - d) / 0.7);
  beam(ctx, { x: ax, y: ay - 30, size: 60 }, { x: -4, y: h * 0.32, size: h * 0.2 }, t, grow(0.25), 1);
  beam(ctx, { x: ax, y: ay - 40, size: 60 }, { x: w + 4, y: -h * 0.02, size: h * 0.24 }, t, grow(0.32), 4);
  beam(ctx, { x: ax, y: ay - 10, size: 70 }, { x: w + 4, y: h * 0.8, size: h * 0.34 }, t, grow(0.4), 8);

  // Stars that shoot out trailing white, hang about spinning, then go again.
  SHOOTERS.forEach((s, i) => {
    const cycle = 9, at0 = 0.55 + i * 0.13;
    if (t < at0) return;
    const age = (t - at0 + (t - at0 > cycle ? i * 0.9 : 0)) % cycle;
    const out = outExpo(clamp01(age / 0.8)), tail = inOut(clamp01((age - 0.5) / 1.1)), leave = 1 - clamp01((age - cycle + 0.35) / 0.35);
    const ex = s.x * w + px * 12, ey = s.y * h + py * 10;
    const x = lerp(ax, ex, out), y = lerp(ay, ey, out);
    if (tail < 1) {
      const tx = lerp(ax, x, tail), ty = lerp(ay, y, tail);
      const d = Math.hypot(x - ax, y - ay) || 1, nx = -(y - ay) / d, ny = (x - ax) / d;
      for (const side of [-1, 1]) {
        const o = side * s.r * 0.55, wd = s.r * 0.34;
        poly(ctx, '#ffffff', tx, ty, x + nx * (o - wd), y + ny * (o - wd), x + nx * (o + wd), y + ny * (o + wd));
      }
    }
    const size = s.r * (w < 700 ? 0.65 : 1) * leave * clamp01(age / 0.15);
    star5(ctx, x, y, size, 0.35 + age * 0.35 + (1 - out) * 4, s.c);
  });
  LOOSE_STARS.forEach((s, i) => {
    const k = pop(t, 0.6 + i * 0.07);
    star5(ctx, s.x * w + px * 16, s.y * h + py * 12 + Math.sin(t * 0.9 + i) * 6, s.r * (w < 700 ? 0.6 : 1) * k, Math.sin(t * 0.5 + i * 2) * 0.5 + i, s.c);
  });
  twinkles(ctx, e, ['#ffffff'], 16);
};

const black: Paint = (ctx, e) => {
  const { w, h, t } = e;
  // The moire flower: petals of nested lines, turning.
  const fr = Math.min(w, h * 1.4) * 0.42;
  stamp(ctx, 'moire', w * 0.93 + e.px * 10, h * 0.1 + e.py * 8, fr * pop(t, 0.05, 0.7), t * 0.05, 1.02, g => {
    g.strokeStyle = '#77777c';
    g.lineWidth = 0.017;
    for (let i = 0; i < 12; i++) {
      g.rotate(TAU / 12);
      g.beginPath();
      for (let q = 0; q < 5; q++) {
        const k = 1 - q * 0.18, s = 0.06 + q * 0.035;
        g.moveTo(0, -s);
        g.bezierCurveTo(0.32 * k, -0.42, 0.18 * k, -0.7 * k - 0.1, 0, -k);
        g.bezierCurveTo(-0.18 * k, -0.7 * k - 0.1, -0.32 * k, -0.42, 0, -s);
      }
      g.stroke();
    }
  }, fr);
  // Houndstooth up the far corner, sliding.
  const pattern = ctx.createPattern(houndstooth() as CanvasImageSource, 'repeat');
  if (pattern) {
    const k = outExpo(clamp01((t - 0.1) / 0.8));
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(w + 2, h - h * 0.62 * k);
    ctx.lineTo(w + 2, h + 2);
    ctx.lineTo(w - w * 0.4 * k, h + 2);
    ctx.closePath();
    ctx.clip();
    pattern.setTransform(new DOMMatrix().translate(-t * 10, t * 5).rotate(-14).skewX(-12).scale(0.85));
    ctx.fillStyle = pattern;
    ctx.fillRect(w * 0.55, h * 0.3, w * 0.5, h * 0.75);
    ctx.restore();
  }
  pylons(ctx, e, '#ffffff', 0.32);
  floor(ctx, e, 'down', 3);
  const dots: [number, number, number, string][] = [
    [0.05, 0.5, 0.1, '#7c2c48'], [0.62, 0.13, 0.07, '#0c7a48'], [0.32, 0.1, 0.05, '#ffffff'], [0.97, 0.52, 0.07, '#ffd21c'], [0.45, 0.93, 0.06, '#8a8a8a'],
  ];
  dots.forEach(([x, y, s, c], i) => {
    const r = Math.min(w, h * 1.4) * s * pop(t, 0.3 + i * 0.08) * (1 + 0.04 * Math.sin(t * 2 + i));
    ring(ctx, x * w + e.px * 9, y * h + e.py * 7, r, r * 0.16, c);
    disc(ctx, x * w + e.px * 9, y * h + e.py * 7, r * 0.62, c);
  });
  cluster(ctx, e, [[1, YELLOW], [0.93, '#0b0b0d'], [0.9, YELLOW], [0.78, '#ffffff'], [0.5, YELLOW]], [
    { dx: -0.95, dy: -0.36, r: 0.36, spec: '#b8486e' }, { dx: 0.94, dy: -0.46, r: 0.28, spec: '#0fa35f' },
    { dx: -0.72, dy: -0.8, r: 0.24, spec: [[1, '#35d3ff'], [0.82, '#ffffff'], [0.66, '#ff7ab8'], [0.48, '#8a8a8a']] },
    { dx: 0.96, dy: 0.36, r: 0.3, spec: [[1, '#ff9c1a'], [0.82, '#ffffff'], [0.64, '#b98aff'], [0.44, INK]] },
  ]);
  const blooms: [number, number, number][] = [[0.09, 0.36, 26], [0.52, 0.08, 20], [0.9, 0.62, 28], [0.03, 0.88, 22]];
  blooms.forEach(([x, y, r], i) => daisy(ctx, x * w + e.px * 14, y * h + e.py * 11, r * pop(t, 0.5 + i * 0.08), t * 0.3 + i, i % 2 ? 6 : 8, i % 2 ? GOLD : '#fff4b0', i % 2 ? INK : GOLD));
  twinkles(ctx, e, ['#ffffff'], 20, 9);
};

const orange: Paint = (ctx, e) => {
  const { w, h, t } = e;
  pylons(ctx, e, '#ffc48a', 0.5);
  // Torn red paper, folding.
  const f = Math.sin(t * 0.8) * 12;
  const k = outExpo(clamp01(t / 0.7));
  at(ctx, w + (1 - k) * 300, h * 0.1, 0, 1, () => {
    poly(ctx, '#ff2a12', -w * 0.24, 20 + f, -w * 0.04, h * 0.02, 10, h * 0.2, -w * 0.1, h * 0.17 + f);
    poly(ctx, '#d81a0c', -w * 0.1, h * 0.17 + f, 10, h * 0.2, 10, h * 0.42, -w * 0.13, h * 0.32 - f);
    poly(ctx, '#ff4a1c', -w * 0.17, h * 0.42 - f, -w * 0.02, h * 0.36, 10, h * 0.56, -w * 0.08, h * 0.52);
  });
  floor(ctx, e, 'up', 1);
  // Quavers along a stave, bouncing to the beat.
  const note = (x: number, y: number, s: number, c: string, pair: boolean) => at(ctx, x, y, -0.22, s, () => {
    ctx.fillStyle = c;
    for (const o of pair ? [0, 1] : [0]) {
      ctx.beginPath();
      ctx.ellipse(o, 0, 0.27, 0.2, -0.4, 0, TAU);
      ctx.fill();
      ctx.fillRect(o + 0.17, -1.1, 0.09, 1.1);
    }
    if (pair) ctx.fillRect(0.17, -1.2, 1.09, 0.24);
    else poly(ctx, c, 0.17, -1.12, 0.62, -0.7, 0.5, -0.4, 0.46, -0.66, 0.26, -0.78);
  });
  for (let i = 0; i < 8; i++) {
    const s = ((i / 8 + t * 0.03) % 1), beat = Math.abs(Math.sin(t * 3.4 + i * 0.8));
    note(lerp(w * 0.52, w * 1.04, s), h * (0.05 + s * 0.14) - beat * 12, 26 * pop(t, 0.2 + i * 0.05), '#ffffff', i % 3 === 1);
  }
  ctx.fillStyle = INK;
  ctx.save();
  ctx.translate(0, h * 0.74);
  ctx.rotate(-0.09);
  const run = w * 0.26 * k;
  ctx.fillRect(-10, 0, run, 3);
  ctx.fillRect(-10, 44, run, 3);
  for (let i = 0; i < 6; i++) if (24 + i * 60 < run - 20) note(24 + i * 60, 40 - ((i * 5) % 4) * 8 - Math.abs(Math.sin(t * 3.4 + i)) * 7, 30, INK, i % 2 === 0);
  ctx.restore();
  cluster(ctx, e, [[1, '#a9e61a'], [0.95, '#ffffff'], [0.72, '#2cb9ff']], [
    { dx: -0.95, dy: -0.35, r: 0.42, spec: INK }, { dx: 0.98, dy: -0.32, r: 0.36, spec: '#ffffff' },
    { dx: -0.78, dy: -0.82, r: 0.24, spec: [[1, '#8be3f7'], [0.8, '#ff2fa0'], [0.62, '#ffffff'], [0.44, '#8a8a8a']] },
    { dx: 0.94, dy: 0.42, r: 0.26, spec: [[1, INK], [0.88, '#d5e62a'], [0.6, '#ff9c55'], [0.4, '#9be0b4']] },
    { dx: -0.86, dy: 0.62, r: 0.28, spec: '#ffffff' },
  ]);
  daisy(ctx, e.ax - e.ar * 1.02, e.ay - e.ar * 0.42, 34 * pop(t, 0.6), t * 0.5, 7, '#ffe98a', '#ff6a00');
  twinkles(ctx, e, ['#ffffff', INK], 16, 21);
};

const green: Paint = (ctx, e) => {
  const { w, h, t } = e;
  pylons(ctx, e, '#eaffb0', 0.55);
  const r = rng(12);
  for (let i = 0; i < 17; i++) {
    const right = i % 4 !== 0;
    const x = (right ? lerp(0.6, 1.02, r()) : lerp(-0.02, 0.3, r())) * w, y = r() * h * 0.92, s = 18 + r() * 30, k = pop(t, 0.15 + r() * 0.6);
    const float = Math.sin(t * 0.8 + i) * 6;
    if (i % 3 === 0) {
      const c = s * 0.8 * k;
      const gx = x + e.px * s * 0.4, gy = y + float;
      gear(ctx, gx, gy, c, 12, t * 0.3 + i, '#ffb21c', 0);
      disc(ctx, gx, gy, c * 0.66, '#ffffff');
    } else clover(ctx, x + e.px * s * 0.5, y + float + e.py * s * 0.4, s * k, t * 0.18 * (i % 2 ? 1 : -1) + i, i % 3 === 1 ? '#0a52d8' : '#1d6a18', i % 3 === 1 ? '#0a37a8' : '#b8f03c', i % 3 === 1 ? undefined : '#0f3f10');
  }
  floor(ctx, e, 'down', 5);
  cluster(ctx, e, [[1, INK], [0.95, '#8fe000'], [0.93, INK], [0.87, '#ffffff'], [0.66, '#ffd21c']], [
    { dx: -0.96, dy: -0.28, r: 0.36, spec: [[1, INK], [0.86, '#3ac8ff'], [0.72, '#ffffff'], [0.55, INK], [0.42, '#ff7a1a']] },
    { dx: -0.6, dy: -0.9, r: 0.24, spec: [[1, INK], [0.86, '#c51ae6'], [0.68, INK], [0.56, '#ff6a13']] },
    { dx: 0.92, dy: -0.52, r: 0.28, spec: [[1, '#ffffff'], [0.84, '#ff3f9a'], [0.62, '#35d3ff'], [0.4, '#c51ae6']] },
    { dx: 0.88, dy: 0.62, r: 0.42, spec: [[1, INK], [0.86, '#d5f02a'], [0.7, INK], [0.52, '#ff9c1a'], [0.34, '#ffffff']] },
    { dx: 0.5, dy: -0.96, r: 0.24, spec: INK },
  ]);
  daisy(ctx, e.ax - e.ar * 1.0, e.ay + e.ar * 0.5, 44 * pop(t, 0.6), -t * 0.4, 8, '#ffe62a', undefined, 0.09);
  daisy(ctx, e.ax + e.ar * 0.94, e.ay - e.ar * 0.9, 34 * pop(t, 0.7), t * 0.5, 6, '#fff6b8', '#ffc400');
  twinkles(ctx, e, ['#ffffff'], 18, 4);
};

const cloud = (ctx: Ctx, x: number, y: number, w: number, s: number, fill: string) => {
  ctx.strokeStyle = fill;
  ctx.lineCap = 'round';
  ctx.lineWidth = s;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + w, y);
  ctx.moveTo(x + w * 0.22, y + s * 0.98); ctx.lineTo(x + w * 1.16, y + s * 0.98);
  ctx.moveTo(x - w * 0.16, y + s * 1.96); ctx.lineTo(x + w * 0.62, y + s * 1.96);
  ctx.stroke();
  ctx.lineCap = 'butt';
};

const red: Paint = (ctx, e) => {
  const { w, h, t } = e;
  pylons(ctx, e, '#ff9a8a', 0.4);
  const k = outExpo(clamp01(t / 0.9)), s = Math.min(26, h * 0.03);
  const drift = Math.sin(t * 0.25) * 26;
  cloud(ctx, w * 0.66 + (1 - k) * w * 0.5 - drift, h * 0.1, w * 0.4, s, INK);
  cloud(ctx, w * 0.8 + (1 - k) * w * 0.5 + drift * 0.7, h * 0.42, w * 0.3, s, INK);
  cloud(ctx, -w * 0.14 - (1 - k) * w * 0.4 + drift, h * 0.54, w * 0.26, s, INK);
  cloud(ctx, w * 0.1 - (1 - k) * w * 0.4 - drift * 0.5, h * 0.06, w * 0.2, s * 0.8, '#c40f06');
  floor(ctx, e, 'up', 7);
  const flowers: [number, number, number, string, string][] = [
    [0.95, 0.9, 62, INK, '#f5170b'], [0.86, 0.96, 46, INK, '#f5170b'], [0.05, 0.3, 40, '#ffffff', '#f5170b'], [0.02, 0.76, 56, INK, '#ffd21c'],
    [0.99, 0.66, 40, '#ffffff', INK], [0.12, 0.92, 34, GOLD, '#c40f06'], [0.56, 0.05, 28, GOLD, '#c40f06'],
  ];
  flowers.forEach(([x, y, r, c, d], i) => blossom(ctx, x * w + e.px * r * 0.3, y * h + e.py * r * 0.25, r * (w < 700 ? 0.65 : 1) * pop(t, 0.3 + i * 0.06), t * 0.2 * (i % 2 ? -1 : 1) + i, c, d));
  // Petals coming down.
  const r = rng(31);
  for (let i = 0; i < (e.lean ? 8 : 16); i++) {
    const fall = (r() + t * (0.03 + r() * 0.035)) % 1, x0 = r();
    at(ctx, ((x0 + fall * 0.24) % 1) * w + Math.sin(t * 1.4 + i) * 18, fall * (h + 40) - 20, t * 1.1 + i, 5 + r() * 6, () => {
      ctx.fillStyle = i % 3 ? '#ffb3ac' : '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, 0, 1.1, 0.62, 0, 0, TAU);
      ctx.fill();
    });
  }
  cluster(ctx, e, [[1, GOLD], [0.95, '#ffffff'], [0.72, '#c9a800'], [0.62, '#ffffff'], [0.44, '#f5170b']], [
    { dx: -0.92, dy: -0.5, r: 0.36, spec: INK }, { dx: 0.76, dy: -0.8, r: 0.26, spec: '#ffffff' },
    { dx: 0.98, dy: 0.24, r: 0.4, spec: [[1, '#ffffff'], [0.88, '#ff2fd0'], [0.74, '#ffffff'], [0.62, '#ff9c1a'], [0.44, '#b98aff']] },
    { dx: -0.98, dy: 0.36, r: 0.3, spec: [[1, INK], [0.84, '#35d3ff'], [0.66, '#ffffff'], [0.46, '#ff7ab8']] },
  ]);
  daisy(ctx, e.ax - e.ar * 1.05, e.ay - e.ar * 0.06, 34 * pop(t, 0.55), t * 0.4, 7, '#ffe98a', '#f5170b');
  twinkles(ctx, e, ['#ffffff'], 14, 17);
};

/** A shard of lightning along x, jagged once in the middle. */
const bolt = (ctx: Ctx, x: number, y: number, len: number, rot: number, fill: string) => at(ctx, x, y, rot, len, () =>
  poly(ctx, fill, -1, 0.02, -0.02, -0.12, -0.1, 0.0, 1, -0.03, 0.06, 0.13, 0.13, 0.03));

const purple: Paint = (ctx, e) => {
  const { w, h, t } = e;
  pylons(ctx, e, '#c9a8ff', 0.5);
  // Red dashes flying across, then black shards.
  ctx.save();
  ctx.globalAlpha = clamp01(t * 3);
  for (const [x0, y0, x1, y1] of [[0.62, 0.72, 1.02, 0.26], [0.6, 0.6, 1.02, 0.54], [0.84, 1, 0.97, -0.01], [-0.01, 0.42, 0.24, 0.1]]) {
    dashes(ctx, w * x0, h * y0, w * x1, h * y1, 5, 26, 18, t * 60, '#ff2436');
  }
  ctx.restore();
  const shards: [number, number, number, number, string, number][] = [
    [0.86, 0.2, 0.2, -1.0, INK, 0], [0.95, 0.42, 0.19, -0.92, INK, 1], [0.76, 0.12, 0.13, -1.05, INK, 2], [1.0, 0.12, 0.16, -0.9, INK, 3],
    [0.06, 0.62, 0.15, -0.35, '#ffffff', 4], [0.12, 0.3, 0.1, -0.7, INK, 5], [0.9, 0.7, 0.15, -1.0, YELLOW, 6], [0.03, 0.14, 0.12, -0.9, YELLOW, 7],
  ];
  shards.forEach(([x, y, s, rot, c, i]) => {
    // They jolt rather than drift.
    const jolt = Math.floor(t * 3 + i * 0.37) % 5 === 0 ? 1.1 : 1;
    bolt(ctx, x * w + e.px * 12, y * h + e.py * 9, Math.min(w, h * 1.7) * s * pop(t, 0.1 + i * 0.05, 0.35) * jolt, rot + (jolt - 1) * 0.6, c);
  });
  floor(ctx, e, 'down', 2);
  cluster(ctx, e, [[1, INK], [0.86, '#ffffff'], [0.7, INK], [0.54, '#ffffff'], [0.36, INK]], [
    { dx: -0.9, dy: -0.48, r: 0.32, spec: YELLOW }, { dx: 0.92, dy: -0.5, r: 0.3, spec: [[1, INK], [0.86, '#ff2436'], [0.6, INK], [0.42, YELLOW]] },
    { dx: 0.9, dy: 0.5, r: 0.36, spec: '#ffffff' }, { dx: -0.95, dy: 0.42, r: 0.28, spec: [[1, '#8fe8b0'], [0.7, INK], [0.5, '#8fe8b0']] },
  ]);
  daisy(ctx, e.ax - e.ar * 1.02, e.ay - e.ar * 0.02, 46 * pop(t, 0.5), t * 0.35, 6, YELLOW, undefined, 0.1);
  bolt(ctx, e.ax + e.ar * 1.02, e.ay - e.ar * 0.1, e.ar * 0.42 * pop(t, 0.45, 0.35), -1.1, YELLOW);
  twinkles(ctx, e, ['#ffffff'], 18, 8);
};

const pink: Paint = (ctx, e) => {
  const { w, h, t } = e;
  // Stage curtains of light.
  for (let i = 0; i < 7; i++) {
    const x = ((i / 7 + t * 0.012) % 1.15 - 0.08) * w;
    ctx.fillStyle = i % 2 ? '#ff7af4' : '#f535e4';
    ctx.fillRect(x, 0, w * (i % 2 ? 0.05 : 0.08), h);
  }
  pylons(ctx, e, '#ffd0fb', 0.55);
  const hexes: [number, number, number, string][] = [[0.86, 0.3, 62, '#5a16d6'], [0.95, 0.52, 48, '#ffffff'], [0.76, 0.12, 46, '#1b49ff'], [0.05, 0.6, 58, '#ffffff'], [0.98, 0.1, 54, INK], [0.14, 0.2, 40, '#5a16d6']];
  hexes.forEach(([x, y, r, c], i) => at(ctx, x * w + e.px * 13, y * h + e.py * 10 + Math.sin(t + i) * 7, t * 0.25 * (i % 2 ? -1 : 1), pop(t, 0.2 + i * 0.06), () => {
    ctx.strokeStyle = c;
    ctx.lineWidth = r * 0.17;
    hexPath(ctx, r);
    ctx.stroke();
  }));
  floor(ctx, e, 'up', 9);
  cluster(ctx, e, [[1, INK], [0.94, '#ffffff'], [0.76, '#ff4ff0'], [0.7, '#ffffff'], [0.5, '#c6ff2e']], [
    { dx: -0.94, dy: 0.32, r: 0.4, spec: INK }, { dx: 0.94, dy: -0.42, r: 0.32, spec: [[1, '#ffffff'], [0.84, '#1b49ff'], [0.64, '#ffffff'], [0.44, '#ff4ff0']] },
    { dx: -0.74, dy: -0.8, r: 0.26, spec: '#c6ff2e' }, { dx: 0.9, dy: 0.56, r: 0.28, spec: '#ffffff' },
  ]);
  const r = rng(77);
  for (let i = 0; i < (e.lean ? 9 : 18); i++) {
    const rise = (r() + t * (0.03 + r() * 0.04)) % 1, x = r() * w, s = 9 + r() ** 2 * 26, beat = 1 + 0.12 * Math.max(0, Math.sin(t * 4 + i));
    heart(ctx, x + Math.sin(t + i) * 14, h * (1.05 - rise * 1.1), s * beat * clamp01(t * 2), Math.sin(t * 0.8 + i) * 0.3, [INK, '#ffffff', '#c6ff2e', '#5a16d6'][i % 4], i % 4 ? undefined : '#ffffff');
  }
  twinkles(ctx, e, ['#ffffff'], 18, 14);
};

const blue: Paint = (ctx, e) => {
  const { w, h, t } = e;
  // Strips of plaid.
  const plaid = (x: number, y: number, pw: number, ph: number, k: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, pw * k, ph);
    ctx.clip();
    ctx.fillStyle = '#5c86ff';
    ctx.fillRect(x, y, pw, ph);
    ctx.fillStyle = '#c4d5ff';
    for (let i = 0; i < pw / 22 + 1; i++) ctx.fillRect(x + i * 22, y, i % 3 ? 2 : 7, ph);
    for (let i = 0; i < ph / 22 + 1; i++) ctx.fillRect(x, y + i * 22, pw, i % 3 ? 2 : 7);
    ctx.restore();
  };
  const k = outExpo(clamp01(t / 0.8));
  plaid(-4, h * 0.8, w * 0.3, 56, k);
  plaid(w * 0.87 + e.px * 6, 0, 62, h * 0.72, 1);
  pylons(ctx, e, '#b8ccff', 0.55);
  gear(ctx, w * 0.99 + e.px * 9, h * 0.06 + e.py * 7, Math.min(w, h * 1.4) * 0.2 * pop(t, 0.1), 10, t * 0.22, INK);
  gear(ctx, w * 0.83 + e.px * 9, h * 0.38 + e.py * 7, Math.min(w, h * 1.4) * 0.13 * pop(t, 0.2), 9, -t * 0.34, INK);
  gear(ctx, w * 0.02 + e.px * 9, h * 0.46 + e.py * 7, Math.min(w, h * 1.4) * 0.14 * pop(t, 0.3), 9, t * 0.3, '#19e3f2');
  gear(ctx, w * 0.2 + e.px * 9, h * 0.07 + e.py * 7, Math.min(w, h * 1.4) * 0.08 * pop(t, 0.4), 8, -t * 0.5, '#0a2cc0');
  floor(ctx, e, 'up', 6);
  cluster(ctx, e, [[1, '#19e3f2'], [0.9, '#ffffff'], [0.78, '#19e3f2'], [0.6, '#0a3cff']], [
    { dx: -0.95, dy: -0.4, r: 0.34, spec: INK }, { dx: 0.8, dy: -0.76, r: 0.28, spec: [[1, '#ffffff'], [0.86, '#ff2fd0'], [0.66, YELLOW], [0.44, '#0a3cff']] },
    { dx: 0.98, dy: 0.3, r: 0.38, spec: [[1, '#a9e61a'], [0.84, '#ffffff'], [0.68, YELLOW], [0.5, '#ff9c1a']] },
    { dx: -0.88, dy: 0.54, r: 0.26, spec: YELLOW },
  ]);
  const star: [number, number, number][] = [[0.07, 0.24, 46], [0.93, 0.86, 54]];
  star.forEach(([x, y, r], i) => {
    daisy(ctx, x * w + e.px * 14, y * h + e.py * 11, r * 1.16 * pop(t, 0.4 + i * 0.1), t * 0.3, 6, INK);
    daisy(ctx, x * w + e.px * 14, y * h + e.py * 11, r * pop(t, 0.4 + i * 0.1), t * 0.3, 6, '#ff2fd0', INK);
  });
  daisy(ctx, e.ax + e.ar * 1.04, e.ay - e.ar * 0.24, 40 * pop(t, 0.55), t * 0.5, 7, '#ffffff', GOLD);
  twinkles(ctx, e, ['#ffffff'], 20, 3);
};

const yellow: Paint = (ctx, e) => {
  const { w, h, t } = e;
  pylons(ctx, e, '#ffffff', 0.6);
  // A target the size of a wall, and a chequered line curling off it.
  const tr = Math.min(w, h * 1.4) * 0.3 * pop(t, 0.1, 0.6);
  const tx = w * 0.95 + e.px * 8, ty = h * 0.62 + e.py * 6;
  for (let i = 0; i < 7; i++) ring(ctx, tx, ty, tr * (1.42 - i * 0.05), tr * 0.05, ['#ff6a13', '#ffffff', '#06a33c', GOLD, '#ffffff', '#18c6ff', '#ff6a13'][i]);
  const run = (t * 0.12) % 1;
  disc(ctx, tx, ty, tr, INK);
  for (let i = 4; i >= 0; i--) {
    const share = (i + run) / 5;
    ring(ctx, tx, ty, tr * share, tr * 0.1, '#ffffff');
  }
  disc(ctx, tx, ty, tr * 0.08 * (1 + run), INK);
  const checks = 18;
  for (let i = 0; i < checks; i++) {
    const a = -2.5 + i * 0.1 + t * 0.04, d = tr * 1.62, s = tr * 0.13;
    if (i / checks > clamp01(t * 1.4)) break;
    at(ctx, tx + Math.cos(a) * d, ty + Math.sin(a) * d, a, 1, () => {
      ctx.fillStyle = i % 2 ? INK : '#ffffff';
      ctx.fillRect(-s / 2, -s / 2, s, s * 1.1);
      ctx.fillStyle = i % 2 ? '#ffffff' : INK;
      ctx.fillRect(s / 2, -s / 2, s, s * 1.1);
    });
  }
  floor(ctx, e, 'down', 10);
  cluster(ctx, e, [[1, INK], [0.95, '#ffffff'], [0.8, INK], [0.72, '#ffffff'], [0.54, '#ff3a1c']], [
    { dx: -0.8, dy: -0.72, r: 0.26, spec: [[1, '#ff3a1c'], [0.82, '#ffffff'], [0.62, '#1b49ff']] },
    { dx: 0.86, dy: -0.62, r: 0.28, spec: [[1, '#1b49ff'], [0.86, '#ffffff'], [0.7, '#ff3a1c'], [0.52, YELLOW], [0.36, '#1b49ff']] },
    { dx: -0.98, dy: 0.2, r: 0.34, spec: [[1, '#ffffff'], [0.88, '#ff3a1c'], [0.66, '#ffffff'], [0.46, '#ffd21c']] },
    { dx: -0.8, dy: 0.72, r: 0.3, spec: INK },
  ]);
  const stars: [number, number, number, string][] = [[0.05, 0.5, 34, '#ff3a1c'], [0.12, 0.86, 44, '#1b49ff'], [0.03, 0.2, 28, '#ffffff'], [0.7, 0.1, 30, '#ff3a1c'], [0.96, 0.14, 36, '#1b49ff'], [0.86, 0.94, 30, '#ff3a1c']];
  stars.forEach(([x, y, r, c], i) => star5(ctx, x * w + e.px * 15, y * h + e.py * 12 + Math.sin(t + i) * 6, r * pop(t, 0.35 + i * 0.06), t * 0.35 * (i % 2 ? 1 : -1) + i, c));
  daisy(ctx, e.ax + e.ar * 1.02, e.ay + e.ar * 0.2, 38 * pop(t, 0.6), t * 0.4, 7, '#fff6b8', '#ff6a13');
  twinkles(ctx, e, ['#ffffff', INK], 16, 25);
};

/** One straight line. Each is stroked by itself: the GPU has a quick way with a lone line, but not with a path of many. */
const line = (ctx: Ctx, x0: number, y0: number, x1: number, y1: number) => {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
};

/** A telegraph pole in glowing lines. */
const pole = (ctx: Ctx, x: number, y: number, h: number, lean: number, colour: string) => {
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(2, h * 0.012);
  const s = h * 0.13;
  line(ctx, x, y, x + lean, y - h);
  for (const [k, l] of [[0.9, 1], [0.8, 1.25], [0.68, 0.7]] as const) {
    const cx = x + lean * k, cy = y - h * k;
    line(ctx, cx - s * l, cy - s * 0.1 * l, cx + s * l, cy + s * 0.1 * l);
    for (const o of [-0.9, -0.45, 0.45, 0.9]) line(ctx, cx + o * s * l, cy, cx + o * s * l, cy - s * 0.22);
  }
};

const TAPE_FONT = "italic 700 20px 'Golden Plate', Georgia, serif";
/** A length of tape before it repeats: one KEEP OUT, six hazard stripes. */
const TAPE_W = 156, TAPE_H = 34;
let printed: HTMLCanvasElement | null = null;
/** A repeat of tape, printed once at twice its size. */
const tapeRoll = () => {
  if (printed) return printed;
  const roll = document.createElement('canvas');
  roll.width = TAPE_W * 2;
  roll.height = TAPE_H * 2;
  const g = roll.getContext('2d') as Ctx;
  g.scale(2, 2);
  g.fillStyle = '#e9cf16';
  g.fillRect(0, 0, TAPE_W, TAPE_H);
  for (let q = -26; q < TAPE_W + 26; q += 26) {
    poly(g, INK, q, 0, q + 14, 0, q + 10, 5, q - 4, 5);
    poly(g, INK, q, 29, q + 14, 29, q + 10, 34, q - 4, 34);
  }
  g.fillStyle = INK;
  g.font = TAPE_FONT;
  g.fillText('KEEP OUT', 24, 24);
  // Until the lettering has loaded, print it again next time.
  if (document.fonts?.check(TAPE_FONT)) printed = roll;
  return roll;
};
const tape = (ctx: Ctx, x: number, y: number, len: number, rot: number, size: number, slide: number, k: number) => {
  if (k <= 0) return;
  const roll = tapeRoll(), unit = size / TAPE_H, step = TAPE_W * unit, end = len * k;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  for (let d = (((slide * unit) % step) + step) % step - step; d < end; d += step) {
    // Trimmed at both ends rather than clipped.
    const from = Math.max(0, d), to = Math.min(end, d + step);
    if (to <= from) continue;
    ctx.drawImage(roll, ((from - d) / unit) * 2, 0, ((to - from) / unit) * 2, TAPE_H * 2, from, -size / 2, to - from + 0.3, size);
  }
  ctx.restore();
};

const night: Paint = (ctx, e) => {
  const { w, h, t } = e;
  const sky = ctx.createLinearGradient(0, h * 0.35, 0, h);
  sky.addColorStop(0, '#050308');
  sky.addColorStop(0.7, '#1c0c40');
  sky.addColorStop(1, '#451254');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // The town, a row of lit windows along the bottom.
  const r = rng(40);
  let x = -20;
  while (x < w) {
    const bw = 30 + r() * 70, bh = h * (0.05 + r() * 0.1);
    ctx.fillStyle = '#0b0514';
    ctx.fillRect(x, h - bh, bw + 1, bh);
    for (let i = 0; i < bw / 13 - 1; i++) for (let j = 0; j < bh / 15 - 1; j++) {
      const lit = r(), off = r();
      if (lit > 0.72 && Math.sin(t * 0.3 + off * 30) > -0.8) { ctx.fillStyle = lit > 0.93 ? '#19c8ff' : '#ff9a2a'; ctx.fillRect(x + 7 + i * 13, h - bh + 8 + j * 15, 5, 7); }
    }
    x += bw;
  }
  const k = outExpo(clamp01(t / 1.1));
  // Wires, then the poles that carry them.
  ctx.strokeStyle = '#c8250c';
  ctx.lineWidth = 2;
  const wires: [number, number, number, number, number][] = [[-0.02, 0.14, 0.62, 0.02, 0.1], [0.12, 0.0, 1.02, 0.4, 0.06], [-0.02, 0.4, 1.02, 0.18, 0.12], [0.5, 0.0, 1.02, 0.22, 0.05], [-0.02, 0.52, 0.8, 0.6, 0.1]];
  for (const [x0, y0, x1, y1, sag] of wires) {
    ctx.beginPath();
    ctx.moveTo(x0 * w, y0 * h);
    ctx.quadraticCurveTo(((x0 + x1) / 2) * w, ((y0 + y1) / 2 + sag + Math.sin(t * 0.8 + y0 * 9) * 0.006) * h, lerp(x0, x1, k) * w, lerp(y0, y1, k) * h);
    ctx.stroke();
  }
  const poles: [number, number, number, string][] = [[0.08, 0.62, 8, '#ff5a14'], [0.93, 0.7, -10, '#ff5a14'], [0.8, 0.42, 4, '#b83a10'], [0.24, 0.36, -4, '#a5330e'], [0.62, 0.28, 3, '#7a260c']];
  for (const [px, ph, lean, c] of poles) pole(ctx, px * w + e.px * ph * 8, h, h * ph * k, lean, c);
  tape(ctx, w * (w < 700 ? 1.02 : 0.62), -20, h * 1.4, 2.0, 24, t * 14, outExpo(clamp01((t - 0.2) / 1)));
  tape(ctx, -20, h * 0.68, w * 1.1, 0.1, 22, -t * 18, outExpo(clamp01((t - 0.35) / 1)));
  // Rain: slivers on a slant, which draw far faster than lines.
  const drops = e.lean ? 60 : 150;
  ctx.fillStyle = 'rgba(96,150,255,.5)';
  ctx.save();
  ctx.transform(1, 0, -0.16, 1, 0, 0);
  for (let i = 0; i < drops; i++) {
    const speed = 0.9 + r() * 0.8, fall = (r() + t * speed) % 1, len = 18 + speed * 26;
    ctx.fillRect(r() * (w + 200), fall * (h + 80) - 60, 1.4, len);
  }
  ctx.restore();
  twinkles(ctx, e, ['#ffffff'], 10, 6);
};

const PAINT: Record<LookName, Paint> = { title, black, orange, green, red, purple, pink, blue, yellow, night };

/** Draws one look, over everything. */
export const paintScene = (ctx: Ctx, look: LookName, e: Env) => {
  ctx.fillStyle = LOOKS[look].bg;
  ctx.fillRect(0, 0, e.w, e.h);
  PAINT[look](ctx, e);
};

/** The iris's borders, from the outside in: how much bigger than the opening each is. */
const IRIS_RIMS: [number, string][] = [[1.55, INK], [1.36, CREAM], [1.22, INK], [1.1, GOLD]];
export const IRIS_S = 0.75;

/**
 * The cut from one look to the next: a four-point star opens from the anchor,
 * rimmed in black, white and gold, with the new look inside it. The old look is
 * a still (`old`, the size of the scene) laid round the outside in one go;
 * clipping a whole scene to the star, shape by shape, is slow.
 */
export const paintCut = (ctx: Ctx, old: CanvasImageSource, to: LookName, e: Env) => {
  const k = clamp01(e.t / IRIS_S);
  paintScene(ctx, to, e);
  if (k >= 1) return;
  const { ax, ay, w, h } = e;
  const reach = Math.max(Math.hypot(ax, ay), Math.hypot(w - ax, ay), Math.hypot(ax, h - ay), Math.hypot(w - ax, h - ay));
  const r = irisCover(reach) * k ** 2.4 + 30 * backOut(k * 3);
  // From the inside rim out, each reaching just past where the next begins.
  for (let i = IRIS_RIMS.length - 1; i >= 0; i--) {
    ctx.fillStyle = IRIS_RIMS[i][1];
    outsideIris(ctx, ax, ay, r * (IRIS_RIMS[i + 1]?.[0] ?? 1), r * IRIS_RIMS[i][0] + 2, () => ctx.fill());
  }
  outsideIris(ctx, ax, ay, r * IRIS_RIMS[0][0], reach * 1.5, () => {
    ctx.save();
    ctx.clip();
    ctx.drawImage(old, 0, 0, w, h);
    ctx.restore();
  });
};

/** A strip of stripes along a scene's slanted top edge, laid over the scene before it. */
export const paintEdge = (ctx: Ctx, w: number, slant: number, up: boolean, t: number, seed: number) => {
  const l = up ? slant : 0, r = up ? 0 : slant;
  const thin = Math.max(14, slant * 0.26), wide = Math.max(26, slant * 0.55);
  const [a, b] = up ? [{ x: -4, y: l, size: thin }, { x: w + 4, y: r, size: wide }] : [{ x: w + 4, y: r, size: thin }, { x: -4, y: l, size: wide }];
  beam(ctx, a, b, t, clamp01(t / 0.7), seed);
};
