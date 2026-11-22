/**
 * The aurora tundra's world: a winter night of floating snow islands, icicled
 * and planted with frosted pines, under a moon, a field of stars and curtains
 * of aurora, where a nine-tailed spirit fox runs across the sky after a
 * falling star (lib/tundra/tundraLife.ts). Built the way the sky islands are
 * (see the pixel-3d skill): every surface is a cloud of surfels with a
 * material and a shade, light is soft glows, and lib/surfelView.ts turns it
 * into pixel art.
 *
 * No DOM. Coordinates are CSS pixels: x across the page, y down it, z towards
 * the viewer; the plane z = 0 scrolls exactly with the content. Up is -y.
 */

import {
  Builder, Cam, Disc, F, G, GOLDEN, SPACING, SceneBase, V3, fbm, focalFor, hash2, mulberry, norm, rotX, screenClearance, sphere, tube,
} from '../surfelKit';
import { mixHex, ViewConfig, WorldLight, SurfelFrame } from '../surfelView';
import { TundraLife, populateLife, stepLife } from './tundraLife';

// ---------------------------------------------------------------- palette ---

/** Material ramps, darkest first: moonlit, so shadows are deep blue and violet and the light is cool. */
export const RAMPS: string[][] = [
  /* 0 snow     */ ['#2a3462', '#3c4c86', '#5870aa', '#86a2cc', '#bad0ea', '#eef6ff'],
  /* 1 ice      */ ['#16305e', '#1e4c84', '#2c72aa', '#4ea0cc', '#86cce6', '#d6f6ff'],
  /* 2 rock     */ ['#141428', '#20203a', '#2e2c4c', '#403c60', '#565076', '#706a8e'],
  /* 3 pine     */ ['#0a1626', '#0e2234', '#143240', '#1c444c', '#285a58', '#3c7468'],
  /* 4 bark     */ ['#141020', '#201828', '#2c2030', '#3a2a38', '#4a3640', '#5c4448'],
  /* 5 moon     */ ['#aab2dc', '#c2c8e8', '#d6dcf2', '#e8ecf8', '#f6f8fe', '#ffffff'],
  /* 6 fur      */ ['#4e5294', '#6c74b4', '#9aa2d4', '#c4ccec', '#e6ecfa', '#ffffff'],
  /* 7 violet   */ ['#24164e', '#3a2280', '#5638b0', '#7c5ad6', '#a684ee', '#d6c0ff'],
  /* 8 aurora   */ ['#06303e', '#0a4e52', '#107460', '#209c72', '#4cc890', '#a0f0c0'],
  /* 9 teal     */ ['#082a4a', '#0c4466', '#126684', '#1e8ea4', '#46bcc8', '#9ae8ec'],
  /* 10 pink    */ ['#3a1440', '#62225e', '#94387e', '#c8589c', '#ec88be', '#ffc6e2'],
  /* 11 gold    */ ['#4a2a10', '#7a4a14', '#b07a1a', '#e0aa2a', '#f8d052', '#fff4a2'],
  /* 12 ink     */ ['#08081a', '#0e0e24', '#14142e', '#1c1c3a', '#242446', '#2e2e54'],
  /* 13 star    */ ['#ffd27a', '#ffe09a', '#ffecbc', '#fff6dc', '#fffbee', '#ffffff'],
  /* 14 farsnow */ ['#2a3866', '#34447a', '#40528c', '#4e629c', '#5e74ac', '#7086bc'],
  /* 15 farrock */ ['#1a2044', '#202852', '#28305e', '#30386a', '#384276', '#424c82'],
  /* 16 owl     */ ['#3a3c6a', '#585c8e', '#8288b6', '#b0b8da', '#dce2f4', '#ffffff'],
];
export const M = {
  snow: 0, ice: 1, rock: 2, pine: 3, bark: 4, moon: 5, fur: 6, violet: 7, aurora: 8, teal: 9, pink: 10,
  gold: 11, ink: 12, star: 13, farsnow: 14, farrock: 15, owl: 16,
} as const;

/** What open sky and its glows snap to: the night's blues first (plain sky keeps to these), then the aurora and the light. */
export const PALETTE = [
  // Night sky, deepest first.
  '#05071a', '#080c22', '#0c112c', '#101736', '#141e42', '#1a264e', '#20305c', '#283a68', '#304674',
  // Moonlit haze.
  '#3c5484', '#506896', '#6a80b0', '#8ea2cc',
  // Aurora: greens, teal, violet, pink.
  '#0e3c4c', '#12584e', '#1a7e60', '#2aa874', '#56d494', '#9cf2c2',
  '#167088', '#28a0b8', '#3a2a7a', '#5a3aa8', '#8a60d4', '#bc94f0', '#a8407e', '#e07ab4',
  // Starlight and snow.
  '#d4def8', '#f0f4ff', '#ffffff', '#ffe8b0',
];
export const PLAIN = 13;

/** Which way the moonlight comes from: the top right, high, and a little towards the viewer. */
const MOON_DIR = (() => { const v = [0.5, -0.75, 0.5]; const l = Math.hypot(...v); return v.map(c => c / l); })();

export const CONFIG: ViewConfig = {
  ramps: RAMPS,
  palette: PALETTE,
  plainCount: PLAIN,
  sunDir: MOON_DIR,
  ambient: 0.2,
  bounce: 0.28,
  gloomColour: [0.05, 0.06, 0.14],
  noEdge: [M.moon, M.star],
};

// ---------------------------------------------------------------- objects ---

/** A floating island, for the creatures: where it is, its shape, and spots on its snowy top (in its own frame). */
export interface Island {
  body: number;
  R: number;
  z: number;
  far: boolean;
  /** How deep the underside hangs, and the edge's radius at 24 angles round it. */
  H: number;
  edge: number[];
  /** Open snow on its top, clear of trees, in its own frame. */
  spots: V3[];
  /** The tops of its pines, where an owl may sit. */
  treetops: V3[];
}

export interface TundraEvents {
  /** The aurora brightening and dancing: 0 to 1, how far it has risen. */
  surge: number;
  surgeT: number;
  nextSurge: number;
}

export interface TundraScene extends SceneBase {
  islands: Island[];
  life: TundraLife;
  events: TundraEvents;
}

export interface Ctx {
  rand: () => number;
  at: (sx: number, y: number, z: number) => V3;
  k: (z: number) => number;
  sp: (z: number) => number;
  s: number;
  f: number;
  viewW: number;
  viewH: number;
  pageH: number;
  islands: Island[];
}

/** The island's tilt: its top turned towards the viewer, so it reads as seen from slightly above. */
const TILT = rotX(-0.38);

/** A pine laden with snow, standing at `p`, `h` tall: tiers of cone, their upper faces white. */
const pine = (B: Builder, obj: number, p: V3, h: number, sp: number, far: boolean, rand: () => number) => {
  const trunkR = h * 0.07;
  for (let y = 0; y < h * 0.22; y += sp * 0.7) {
    const n = Math.max(5, Math.round((2 * Math.PI * trunkR) / (sp * 0.7)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      B.surfel([p[0] + Math.cos(a) * trunkR, p[1] - y, p[2] + Math.sin(a) * trunkR], [Math.cos(a), 0, Math.sin(a)], sp * 0.8, far ? M.farrock : M.bark, 0.45, obj);
    }
  }
  const tiers = 4;
  for (let tier = 0; tier < tiers; tier++) {
    const r0 = h * (0.34 - tier * 0.065);
    const y0 = p[1] - h * 0.16 - tier * h * 0.19;
    const tall = h * 0.3;
    for (let y = 0; y < tall; y += sp * 0.75) {
      const r = r0 * (1 - y / tall);
      const n = Math.max(4, Math.round((2 * Math.PI * r) / (sp * 0.75)));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + tier * 0.7;
        const d = norm([Math.cos(a), -0.6, Math.sin(a)]);
        // Snow lies on the upper half of each tier, unevenly; the lower rim stays dark.
        const snowy = y / tall > 0.25 + hash2(a * 3 + tier, y) * 0.35 || (y / tall > 0.1 && Math.sin(a * 5 + tier) > 0.4);
        const mat = far ? (snowy ? M.farsnow : M.farrock) : snowy ? M.snow : M.pine;
        B.surfel([p[0] + Math.cos(a) * r, y0 - y, p[2] + Math.sin(a) * r], d, sp * 0.95, mat, (snowy ? 0.6 : 0.45) + (rand() - 0.5) * 0.15, obj);
      }
    }
  }
  return [p[0], p[1] - h * 0.95, p[2]] as V3;
};

/**
 * A floating island: a mounded cap of snow with an irregular edge and pines on
 * it, over an underside of dark rock veined with blue ice, snow drifted under
 * its lip, tapering to a point, with icicles hanging from the rim.
 */
const island = (B: Builder, ctx: Ctx, pos: V3, Rapp: number, z: number, o: { far: boolean; seed: number; trees: number; pond: boolean }): Island => {
  const { rand } = ctx;
  const R = Rapp * ctx.k(z);
  const sp = ctx.sp(z) * (o.far ? 1.8 : 1.2);
  const H = R * 1.25;
  const body = B.body({ kind: 'island', pos, radius: R * 1.5, base: TILT, bob: { amp: R * 0.03, rate: 0.35 + rand() * 0.2, phase: rand() * 6 } });
  const edge: number[] = [];
  for (let i = 0; i < 24; i++) edge.push(R * (0.8 + fbm(Math.cos((i / 24) * Math.PI * 2) * 1.3, Math.sin((i / 24) * Math.PI * 2) * 1.3, 0, o.seed, 3) * 0.45));
  const eAt = (a: number) => {
    const f = ((((a / (Math.PI * 2)) * 24) % 24) + 24) % 24;
    const i = Math.floor(f);
    return edge[i] + (edge[(i + 1) % 24] - edge[i]) * (f - i);
  };
  const snow = o.far ? M.farsnow : M.snow;
  const rock = o.far ? M.farrock : M.rock;
  // A frozen pond on some islands, off to one side.
  const pondC: [number, number] = [(rand() - 0.5) * R * 0.6, (rand() - 0.5) * R * 0.4];
  const pondR = o.pond ? R * 0.32 : 0;

  // The cap: snow mounded into soft drifts, a sparkle here and there.
  const N = Math.round((Math.PI * R * R * 1.15) / (sp * sp));
  for (let i = 0; i < N; i++) {
    const rr = Math.sqrt((i + 0.5) / N);
    const a = i * GOLDEN;
    const e = eAt(a);
    const x = Math.cos(a) * rr * e, zz = Math.sin(a) * rr * e;
    const inPond = pondR > 0 && Math.hypot(x - pondC[0], zz - pondC[1]) < pondR;
    const mound = fbm(x / R * 2.2, zz / R * 2.2, 0, o.seed + 5, 3);
    const h = inPond ? R * 0.01 : (mound - 0.4) * R * 0.22 + (1 - rr * rr) * R * 0.1;
    const out = rr * 0.35;
    const n = norm([Math.cos(a) * out + (mound - 0.5) * 0.3, -1, Math.sin(a) * out]);
    if (inPond) {
      const streak = Math.sin((x + zz) / R * 9) > 0.7;
      B.surfel([x, -h, zz], [0, -1, 0], sp * 0.95, M.ice, streak ? 0.85 : 0.55, body);
      continue;
    }
    const sparkle = !o.far && hash2(x * 0.7, zz * 0.7) > 0.985;
    B.surfel([x, -h, zz], n, sp * 0.95, snow, sparkle ? 1 : 0.5 + (mound - 0.5) * 0.4, body, sparkle ? F.emissive : 0);
  }

  // The underside: rings down to a point, banded rock and ice, snow drifted under the lip.
  for (let y = 0; y < H; y += sp * 0.8) {
    const t = y / H;
    const prof = (1 - t) ** 0.7 * (1 - 0.12 * t) * 1.06;
    const ringR = R * prof;
    const n = Math.max(6, Math.round((2 * Math.PI * ringR) / (sp * 0.85)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const e = eAt(a) * prof + (fbm(Math.cos(a) * 3, t * 6, Math.sin(a) * 3, o.seed + 9, 2) - 0.5) * R * 0.18;
      const nn = norm([Math.cos(a), 0.35 + t * 0.5, Math.sin(a)]);
      const snowLine = 0.08 + fbm(Math.cos(a) * 2, Math.sin(a) * 2, 0, o.seed + 3, 2) * 0.12;
      let mat: number = rock;
      let alb = 0.5 + (fbm(a * 2, t * 10, 0, o.seed + 11, 2) - 0.5) * 0.6;
      if (t < snowLine) { mat = snow; alb = 0.55 - t * 2; }
      else if (!o.far && fbm(Math.cos(a) * 2.5, t * 5, Math.sin(a) * 2.5, o.seed + 13, 3) > 0.6) { mat = M.ice; alb = 0.5 + (t < 0.5 ? 0.1 : 0); }
      // Strata: a darker band every so often.
      if (mat === rock && Math.sin(t * 22 + fbm(a, 0, 0, o.seed, 2) * 4) > 0.75) alb -= 0.25;
      B.surfel([Math.cos(a) * e, y, Math.sin(a) * e], nn, sp * 0.95, mat, alb, body);
    }
  }

  // Icicles hanging from under the lip, longest towards the front.
  if (!o.far) {
    const count = 9 + Math.floor(rand() * 6);
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const t = 0.1 + rand() * 0.12;
      const prof = (1 - t) ** 0.7 * 1.02;
      const e = eAt(a) * prof;
      const root: V3 = [Math.cos(a) * e, t * H, Math.sin(a) * e];
      const L = R * (0.15 + rand() * 0.35) * (Math.sin(a) > 0 ? 1.3 : 0.8);
      tube(B, body, [root, [root[0] * 1.01, root[1] + L, root[2] * 1.01]], u => R * 0.05 * (1 - u * 0.9), sp * 0.8, (u, n) => ({ mat: M.ice, alb: 0.55 + n[0] * 0.2 + u * 0.15 }), F.flow);
    }
  }

  // Pines, standing clear of the pond, and the open snow left between them.
  const treetops: V3[] = [];
  const trees: [number, number][] = [];
  for (let i = 0; i < o.trees; i++) {
    for (let tries = 0; tries < 10; tries++) {
      const a = rand() * Math.PI * 2;
      const rr = 0.2 + rand() * 0.55;
      const x = Math.cos(a) * rr * eAt(a), zz = Math.sin(a) * rr * eAt(a);
      if (pondR && Math.hypot(x - pondC[0], zz - pondC[1]) < pondR + R * 0.12) continue;
      if (trees.some(([tx, tz]) => Math.hypot(tx - x, tz - zz) < R * 0.28)) continue;
      // Taller towards the back, so the front of the island stays open.
      const hgt = R * (0.55 + rand() * 0.45) * (zz < 0 ? 1.15 : 0.85);
      const mound = fbm(x / R * 2.2, zz / R * 2.2, 0, o.seed + 5, 3);
      const ground = -((mound - 0.4) * R * 0.22 + (1 - rr * rr) * R * 0.1);
      treetops.push(pine(B, body, [x, ground, zz], hgt, sp, o.far, rand));
      trees.push([x, zz]);
      break;
    }
  }
  const spots: V3[] = [];
  for (let i = 0; i < 40 && spots.length < 8; i++) {
    const a = rand() * Math.PI * 2;
    const rr = 0.1 + rand() * 0.5;
    const x = Math.cos(a) * rr * eAt(a), zz = Math.sin(a) * rr * eAt(a);
    if (trees.some(([tx, tz]) => Math.hypot(tx - x, tz - zz) < R * 0.22)) continue;
    if (pondR && Math.hypot(x - pondC[0], zz - pondC[1]) < pondR) continue;
    const mound = fbm(x / R * 2.2, zz / R * 2.2, 0, o.seed + 5, 3);
    spots.push([x, -((mound - 0.4) * R * 0.22 + (1 - rr * rr) * R * 0.1), zz]);
  }
  return { body, R, z, far: o.far, H, edge, spots, treetops };
};

/** Stars: single art pixels, a few of them warm, far behind everything, twinkling. */
const stars = (B: Builder, ctx: Ctx) => {
  const { rand, f, viewW, viewH, pageH } = ctx;
  const z = -5 * f;
  const k = ctx.k(z);
  const body = B.body({ kind: 'stars', pos: [0, 0, 0] });
  // At this depth the sky scrolls a fifth as fast, so the field only needs to cover a little more than a window's worth of it.
  const top = viewH / 2 - (viewH / 2) * k, bottom = (pageH - viewH / 2) + (viewH / 2) * k;
  const span = bottom - top;
  const count = Math.min(2600, Math.round((span / k / viewH) * 110 * (viewW / 1400) + 60));
  for (let i = 0; i < count; i++) {
    const p = ctx.at(rand(), top + rand() * span, z);
    const big = rand() < 0.08;
    B.surfel(p, [0, 0, 1], (big ? 3.2 : 2) * k, M.star, rand() < 0.05 ? 0.1 : 0.7 + rand() * 0.3, body, F.emissive);
  }
};

/** The moon, high in the top right, cratered and haloed. */
const moon = (B: Builder, ctx: Ctx) => {
  const z = -2.5 * ctx.f;
  const R = 46 * ctx.s * ctx.k(z);
  const pos = ctx.at(0.86, 70, z);
  const body = B.body({ kind: 'moon', pos, radius: R });
  sphere(B, body, R, ctx.sp(z) * 1.3, d => {
    if (d[2] < -0.1) return null;
    const crater = fbm(d[0] * 3, d[1] * 3, d[2] * 3, 41, 3);
    return { mat: M.moon, alb: 0.75 + d[2] * 0.15 - (crater > 0.58 ? 0.3 : 0) - d[0] * 0.08, flags: F.emissive };
  });
  B.glowAt([0, 0, 0], R * 4.5, [0.22, 0.26, 0.45], body, 0, 0);
  B.glowAt([0, 0, 0], R * 2.3, [0.45, 0.5, 0.7], body, 0, 0.3);
};

/**
 * Curtains of aurora far behind everything: a wavy line across the sky, and
 * from it a hanging sheet of light, green at its foot, rising through teal to
 * violet. One every so often down the page; each shimmers.
 */
const curtains = (B: Builder, ctx: Ctx) => {
  const { rand, f, viewW, pageH, viewH } = ctx;
  const z = -2.2 * f;
  const k = ctx.k(z);
  const count = Math.max(2, Math.round(pageH / 1300));
  for (let c = 0; c < count; c++) {
    // The first stays to the right of the hero's words.
    const y = c === 0 ? viewH * 0.3 : viewH * 0.4 + ((c + rand() * 0.4) / count) * (pageH - viewH * 0.4);
    // Those in the opening view stay to the right of the hero's words.
    // (They're deep, so they scroll slowly: what matters is where they show at the top of the page.)
    const shownAt = viewH / 2 + (y - viewH / 2) / k;
    const x0 = shownAt < viewH * 1.15 ? 0.68 : -0.1, x1 = 1.1;
    const body = B.body({ kind: 'aurora', pos: [0, 0, 0], bob: { amp: 18 * k, rate: 0.12, phase: rand() * 6 } });
    // Rays: thin columns of light a little apart, each its own brightness and height.
    const steps = Math.round(((x1 - x0) * viewW) / 6);
    const ph = rand() * 10;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const sx = x0 + (x1 - x0) * u;
      const wave = Math.sin(u * 7 + ph) * 50 + Math.sin(u * 17 + ph * 2) * 18;
      const base = ctx.at(sx, y + wave, z);
      const fold = 0.55 + 0.45 * Math.sin(u * 9 + ph * 3);
      const ray = 0.35 + 0.9 * (0.5 + 0.5 * Math.sin(u * 140 + ph)) * hash2(Math.floor(u * 60), c);
      const tall = (80 + fold * 110) * k * (0.7 + ray * 0.5);
      const rows = 14;
      for (let r = 0; r < rows; r++) {
        const v = r / (rows - 1);
        const col: V3 = v < 0.3 ? [0.08, 0.55, 0.34] : v < 0.65 ? [0.06, 0.36, 0.46] : [0.3, 0.14, 0.5];
        const fade = (1 - v * 0.75) * fold * 0.8 * ray;
        B.glowAt([base[0], base[1] - v * tall, base[2]], (8 - v * 2) * k, [col[0] * fade, col[1] * fade, col[2] * fade], body, G.flicker, rand());
      }
    }
  }
};

/** Snow falling over the whole page, slowly, drifting side to side. */
const snowfall = (B: Builder, ctx: Ctx) => {
  const { rand, f, pageH, viewH } = ctx;
  const body = B.body({ kind: 'snow', pos: [0, 0, 0] });
  const count = Math.round((pageH / viewH) * 45);
  for (let i = 0; i < count; i++) {
    const z = -(rand() * 0.9) * f;
    const k = ctx.k(z);
    const sx = rand() * 1.1 - 0.05, y = rand() * pageH - 200;
    // None over the hero's words.
    if (y < viewH * (ctx.viewW < 640 ? 1.1 : 1) && sx > (ctx.viewW < 640 ? -0.1 : 0.1) && sx < (ctx.viewW < 640 ? 1.1 : 0.66)) continue;
    const p = ctx.at(sx, y, z);
    B.glowAt(p, (2.4 + rand() * 1.6) * k, [0.9, 0.95, 1.1], body, 0, rand(), 260 * k);
  }
};

// -------------------------------------------------------------------- scene ---

/**
 * Builds the tundra for a window of `viewW` x `viewH` over a page `pageH` tall:
 * the sky things, distant islands, near islands down the gutters on
 * alternating sides, then the creatures.
 */
export const buildScene = (viewW: number, viewH: number, pageH: number, seed = 23): TundraScene => {
  const rand = mulberry(seed);
  const B = new Builder();
  const f = focalFor(viewH);
  const k = (z: number) => (f - z) / f;
  const at = (sx: number, y: number, z: number): V3 => [viewW / 2 + (sx * viewW - viewW / 2) * k(z), y, z];
  const sp = (z: number) => SPACING * k(z);
  const s = Math.min(1.1, Math.max(0.5, viewW / 1400));
  const phone = viewW < 640;
  const islands: Island[] = [];
  const ctx: Ctx = { rand, at, k, sp, s, f, viewW, viewH, pageH, islands };

  stars(B, ctx);
  moon(B, ctx);
  curtains(B, ctx);

  const discs: Disc[] = [];
  const clear = (d: Disc, margin: number) => discs.every(o => screenClearance(d, o, f, viewW, viewH) > margin);
  // Keep the hero's words clear: nothing big in the opening view's left and middle.
  const heroClear = (d: Disc) => {
    const kz = k(d.pos[2]);
    const sx = (d.pos[0] - viewW / 2) / kz + viewW / 2;
    const sy = d.pos[1] / kz + (viewH / 2) * (1 - 1 / kz);
    const r = d.r / kz;
    return !(sy - r < viewH * 0.95 && sx + r > viewW * 0.04 && sx - r < viewW * (phone ? 1 : 0.7));
  };

  // Distant islands first, hazy blue, far behind (they show in the gaps between cards).
  const farCount = Math.max(4, Math.round(pageH / 750));
  for (let i = 0; i < farCount; i++) {
    for (let tries = 0; tries < 12; tries++) {
      const z = -(1.5 + rand() * 1.5) * f;
      const Rapp = (50 + rand() * 40) * s;
      const pos = at(0.08 + rand() * 0.84, ((i + 0.3 + rand() * 0.5) / farCount) * pageH, z);
      const d: Disc = { pos: [pos[0], pos[1] + Rapp * k(z) * 0.5, z], r: Rapp * k(z) * 1.4 };
      if (!clear(d, 10) || !heroClear(d)) continue;
      discs.push(d);
      islands.push(island(B, ctx, pos, Rapp, z, { far: true, seed: seed * 50 + i, trees: 2 + Math.floor(rand() * 3), pond: false }));
      break;
    }
  }

  // The near islands, down the gutters on alternate sides, at a range of depths.
  const first = viewH * 0.55;
  const step = phone ? 600 : 640;
  const nearCount = Math.max(3, Math.floor((pageH - first) / step) + 1);
  for (let i = 0; i < nearCount; i++) {
    const right = i % 2 === 0;
    for (let tries = 0; tries < 14; tries++) {
      const z = -(0.12 + rand() * 0.5) * f;
      const Rapp = (phone ? 80 : 110 + rand() * 40) * s;
      const sx = right ? 0.9 - rand() * 0.06 : 0.1 + rand() * 0.06;
      const pos = at(sx, first + i * step + (rand() - 0.5) * 200 + tries * 30, z);
      const d: Disc = { pos: [pos[0], pos[1] + Rapp * k(z) * 0.45, z], r: Rapp * k(z) * 1.35 };
      if ((!clear(d, 20) || !heroClear(d)) && tries < 13) continue;
      discs.push(d);
      islands.push(island(B, ctx, pos, Rapp, z, { far: false, seed: seed * 10 + i, trees: 2 + Math.floor(rand() * 3), pond: i % 3 === 1 }));
      break;
    }
  }

  snowfall(B, ctx);
  const life = populateLife(B, ctx);
  const packed = B.pack();
  return {
    ...packed,
    focal: f,
    viewW, viewH, pageH,
    islands,
    life,
    events: { surge: 0, surgeT: 0, nextSurge: 50 + rand() * 40 },
  };
};

// ------------------------------------------------------------------ events ---

/** Starts the aurora surge now. */
export const startSurge = (scene: TundraScene) => {
  scene.events.surgeT = 0.001;
};

const SURGE_LENGTH = 22;

/** Runs the world for a frame: the events, the creatures, and the night's light. */
export const stepWorld = (scene: TundraScene, fr: SurfelFrame): WorldLight => {
  const ev = scene.events;
  if (fr.dt > 0) {
    ev.nextSurge -= fr.dt;
    if (ev.nextSurge <= 0 && ev.surgeT === 0) { ev.surgeT = 0.001; ev.nextSurge = 80 + Math.random() * 60; }
    if (ev.surgeT > 0) {
      ev.surgeT += fr.dt;
      if (ev.surgeT > SURGE_LENGTH) ev.surgeT = 0;
    }
  }
  const u = ev.surgeT / SURGE_LENGTH;
  ev.surge = ev.surgeT > 0 ? Math.min(1, u * 5) * Math.min(1, (1 - u) * 4) : 0;
  stepLife(scene, fr.dt, fr as Cam, fr.pointer);
  // The sky deepens from the top of the page to its foot, and greens while the aurora surges.
  const depth = Math.max(0, Math.min(1, fr.scrollY / Math.max(1, scene.pageH - fr.viewH)));
  const top = mixHex('#070a1e', '#0a0f28', depth);
  const bottom = mixHex('#1c2a54', '#28386a', depth);
  const pulse = ev.surge * (0.75 + 0.25 * Math.sin(fr.time * 1.7));
  return {
    sun: 1,
    glow: 1 + ev.surge * 1.1 + scene.life.glowBoost,
    flash: 0,
    gloom: 0,
    tint: [0, 0.035 * pulse, 0.022 * pulse],
    top,
    bottom,
  };
};

