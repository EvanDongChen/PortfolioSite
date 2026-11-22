/**
 * The phoenix canyon's world: a deep sandstone canyon at dusk, its walls
 * running down both sides of the page in layers (near, middle and far in the
 * haze), banded in red and pale strata and stepping out in ledges, with
 * hoodoos, saguaros and flowering scrub standing on them, nests of the
 * phoenix tucked on some, and thermals shimmering up between the walls. The
 * sun sets in the gap above. The phoenix (lib/canyon/canyonLife.ts) glides
 * and circles the thermals, and now and then burns away to ash and is reborn.
 * Built the way the sky islands are (see the pixel-3d skill), drawn by
 * lib/surfelView.ts.
 *
 * No DOM. Coordinates are CSS pixels: x across the page, y down it, z towards
 * the viewer; the plane z = 0 scrolls exactly with the content. Up is -y.
 */

import {
  Builder, Cam, F, G, SPACING, SceneBase, V3, ellipsoid, fbm, focalFor, hash2, mulberry, norm, sphere, tube,
} from '../surfelKit';
import { mixHex, ViewConfig, WorldLight, SurfelFrame } from '../surfelView';
import { CanyonLife, populateLife, stepLife } from './canyonLife';

// ---------------------------------------------------------------- palette ---

/** Material ramps, darkest first: dusk, so shadows go violet and the light is warm. */
export const RAMPS: string[][] = [
  /* 0 redrock  */ ['#2a1430', '#4a1e36', '#782a34', '#a84034', '#d0643c', '#f09858'],
  /* 1 paleband */ ['#3a1e3a', '#5e3040', '#8e4a48', '#bc6e58', '#e09a70', '#f8c898'],
  /* 2 darkband */ ['#1a1028', '#2a1834', '#3c2240', '#52304a', '#6a4054', '#86545e'],
  /* 3 sage     */ ['#1c2430', '#26383a', '#365044', '#4c6a4e', '#68865a', '#90a46a'],
  /* 4 cactus   */ ['#102a2a', '#163c32', '#22523a', '#306c44', '#4a8a4e', '#70a85a'],
  /* 5 bloom    */ ['#4a1440', '#7a1e5a', '#b03078', '#e05894', '#f888b4', '#ffc0d8'],
  /* 6 crimson  */ ['#3a0a1e', '#6a1024', '#a81c24', '#e03a22', '#ff6a28', '#ff9e48'],
  /* 7 gold     */ ['#5a2a08', '#8a4a0a', '#c07a10', '#f0aa20', '#ffd040', '#fff090'],
  /* 8 flame    */ ['#e83a10', '#ff6a18', '#ff9a28', '#ffc848', '#fff090', '#ffffff'],
  /* 9 ash      */ ['#1a1418', '#2a2226', '#3c3236', '#504448', '#68585a', '#80706e'],
  /* 10 ember   */ ['#5a0a08', '#8a1a0a', '#c03a0e', '#f06a1a', '#ffa030', '#ffd870'],
  /* 11 ink     */ ['#0e0812', '#160c1a', '#1e1222', '#28182c', '#322036', '#3c2840'],
  /* 12 sun     */ ['#ff7a3a', '#ff9448', '#ffae5a', '#ffc874', '#ffe09a', '#fff4c8'],
  /* 13 haze    */ ['#3a2a5a', '#4a3468', '#5c4076', '#6e4c84', '#825a90', '#966a9c'],
  /* 14 farhaze */ ['#5a3a6e', '#6a4478', '#7c4e82', '#8e5a8a', '#a06892', '#b4789a'],
  /* 15 twig    */ ['#1e1218', '#2c1a1e', '#3c2424', '#4e302a', '#623e30', '#784e38'],
  /* 16 swift   */ ['#140e1e', '#1e1628', '#2a1e34', '#382840', '#46324c', '#563e58'],
];
export const M = {
  red: 0, pale: 1, dark: 2, sage: 3, cactus: 4, bloom: 5, crimson: 6, gold: 7, flame: 8, ash: 9, ember: 10,
  ink: 11, sun: 12, haze: 13, farhaze: 14, twig: 15, swift: 16,
} as const;

/** What open sky and its glows snap to: dusk, indigo overhead to an orange glow low down, then flame and heat. */
export const PALETTE = [
  '#160f30', '#1e1240', '#28164e', '#361a5a', '#4a2066', '#62286e', '#7e3072', '#9c3a72', '#b8466c', '#d25664', '#e66c5c', '#f2865a', '#f8a460', '#fcc274',
  // Flame and its light.
  '#c03a0e', '#ff5a1e', '#ff8a28', '#ffb03a', '#ffd860', '#fff0a8', '#ffffff',
  // Heat haze.
  '#ffc8a0',
];
export const PLAIN = 14;

/** Which way the light comes from: the low sun up in the gap, warm, and well towards the viewer. */
const SUN_DIR = (() => { const v = [0.35, -0.55, 0.75]; const l = Math.hypot(...v); return v.map(c => c / l); })();

export const CONFIG: ViewConfig = {
  ramps: RAMPS,
  palette: PALETTE,
  plainCount: PLAIN,
  sunDir: SUN_DIR,
  ambient: 0.24,
  bounce: 0.18,
  gloomColour: [0.1, 0.05, 0.12],
  noEdge: [M.sun, M.flame],
};

// ---------------------------------------------------------------- objects ---

/** A ledge on a wall: the middle of its top's front edge, how wide it is across, and which way is out from the wall. */
export interface Ledge { p: V3; w: number; out: number; z: number }

/** A rising column of warm air the phoenix circles up in. */
export interface Thermal { x: number; y: number; z: number }

export interface CanyonEvents {
  /** Seconds until the phoenix next burns away on its own. */
  nextBurn: number;
}

export interface CanyonScene extends SceneBase {
  ledges: Ledge[];
  /** Ledges with a nest on them, for the phoenix to be reborn from. */
  nests: { ledge: number; body: number }[];
  thermals: Thermal[];
  life: CanyonLife;
  events: CanyonEvents;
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
}

/** The strata: which rock, and how light, at height `y` (a little wavy across `x`). */
const stratum = (x: number, y: number, seed: number): { mat: number; alb: number } => {
  const v = y + Math.sin(x * 0.01 + seed) * 14 + (fbm(x * 0.004, y * 0.002, 0, seed, 2) - 0.5) * 60;
  const band = ((v / 46) % 9 + 9) % 9;
  if (band < 1.2) return { mat: M.pale, alb: 0.62 };
  if (band < 1.6) return { mat: M.dark, alb: 0.5 };
  if (band < 4.5) return { mat: M.red, alb: 0.5 + (band - 1.6) * 0.04 };
  if (band < 5.6) return { mat: M.pale, alb: 0.5 };
  if (band < 7.8) return { mat: M.red, alb: 0.46 };
  return { mat: M.dark, alb: 0.56 };
};

/**
 * One wall of the canyon, down one side of the page at depth `z`: a broad face
 * banded in strata, its inner edge stepping in and out in ledges of rock (each
 * jutting segment has a lit top), with the cliff's side running back from the
 * edge. `reach` is how far across the window the edge comes on average.
 */
const wall = (B: Builder, ctx: Ctx, side: -1 | 1, z: number, reach: number, o: { seed: number; far: 0 | 1 | 2; ledges?: Ledge[]; spacing: number }) => {
  const { rand, viewW, viewH, pageH } = ctx;
  const k = ctx.k(z);
  const sp = ctx.sp(z) * o.spacing;
  const body = B.body({ kind: 'wall', pos: [0, 0, 0] });
  // Deep walls scroll slower, so they only need to span what shows of them.
  const top = viewH / 2 - (viewH / 2) * k - 80 * k, bottom = pageH - viewH / 2 + (viewH / 2) * k + 80 * k;
  // The edge, as segments of rock each jutting its own amount.
  const segs: { y0: number; y1: number; jut: number }[] = [];
  for (let y = top; y < bottom;) {
    const h = (70 + rand() * 170) * k;
    segs.push({ y0: y, y1: y + h, jut: rand() < 0.5 ? 0.01 + rand() * 0.035 : rand() * 0.008 });
    y += h;
  }
  const edgeAt = (y: number) => {
    const s = segs.find(g => y >= g.y0 && y < g.y1) ?? segs[segs.length - 1];
    const sx = reach + s.jut + (fbm(y * 0.01 / k, 0, 0, o.seed, 2) - 0.5) * 0.012;
    return side < 0 ? sx : 1 - sx;
  };
  const xOf = (sx: number) => ctx.at(sx, 0, z)[0];
  const outer = side < 0 ? xOf(-0.03) : xOf(1.03);
  const relief = 14 * k;
  const mats = (x: number, y: number) => {
    if (o.far === 2) return { mat: M.farhaze, alb: 0.45 + (stratum(x, y, o.seed).alb - 0.5) * 0.6 };
    if (o.far === 1) {
      const s = stratum(x / k, y / k, o.seed);
      return { mat: M.haze, alb: s.mat === M.pale ? 0.62 : s.mat === M.dark ? 0.32 : 0.48 };
    }
    return stratum(x, y, o.seed);
  };
  const depthBack = 80 * k;
  for (let y = top; y < bottom; y += sp * 0.85) {
    const edge = xOf(edgeAt(y));
    // The face, with a little relief.
    const from = Math.min(outer, edge), to = Math.max(outer, edge);
    for (let x = from; x <= to; x += sp * 0.85) {
      const n1 = fbm(x * 0.02 / k, y * 0.02 / k, 0, o.seed + 3, 2);
      const nx = (fbm((x + 6) * 0.02 / k, y * 0.02 / k, 0, o.seed + 3, 2) - n1) * 4;
      const ny = (fbm(x * 0.02 / k, (y + 6) * 0.02 / k, 0, o.seed + 3, 2) - n1) * 4;
      const m = mats(x, y);
      // Near the edge the face rounds back towards the cliff's side.
      const toEdge = Math.abs(x - edge) / (40 * k);
      const round = toEdge < 1 ? (1 - toEdge) ** 2 : 0;
      const n = norm([-nx + round * side * -0.9, -ny, 1]);
      B.surfel([x, y, z + (n1 - 0.5) * relief - round * 20 * k], n, sp * 0.95, m.mat, m.alb + (n1 - 0.5) * 0.3, body);
    }
    // The cliff's side, running back from the edge.
    if (o.far !== 2) {
      for (let d = 16 * k; d < depthBack; d += sp * 1.2) {
        const m = mats(edge, y);
        B.surfel([edge, y, z - d], [-side, 0, 0.25], sp * 1.25, m.mat, m.alb - 0.12, body);
      }
    }
  }
  // Lit tops wherever a segment juts out further than the one above it: the ledges.
  for (let i = 1; i < segs.length; i++) {
    const s = segs[i], above = segs[i - 1];
    if (s.jut <= above.jut + 0.008) continue;
    const y = s.y0;
    const e0 = xOf(side < 0 ? reach + above.jut : 1 - reach - above.jut);
    const e1 = xOf(edgeAt(y + 1));
    const from = Math.min(e0, e1) - 6 * k, to = Math.max(e0, e1);
    for (let x = from; x <= to; x += sp * 0.85) {
      for (let d = 0; d < depthBack; d += sp * 1.1) {
        B.surfel([x, y, z + 4 * k - d], [0, -1, 0.1], sp * 0.95, o.far === 0 ? M.pale : o.far === 1 ? M.haze : M.farhaze, 0.66 + (fbm(x * 0.03, d * 0.03, 0, o.seed, 2) - 0.5) * 0.3, body);
      }
    }
    if (o.ledges && o.far === 0) o.ledges.push({ p: [(e0 + e1) / 2, y, z - 10 * k], w: Math.abs(e1 - e0), out: -side, z });
  }
  void viewW;
};

/** A hoodoo: a spire of stacked, banded rock pinched at the waist, under a darker capstone. */
const hoodoo = (B: Builder, ctx: Ctx, at: V3, h: number, seed: number) => {
  const sp = ctx.sp(at[2]);
  const body = B.body({ kind: 'hoodoo', pos: at });
  const lumps = 4;
  for (let i = 0; i < lumps; i++) {
    const u = i / lumps;
    const r = h * (0.17 - u * 0.04) * (i % 2 ? 0.85 : 1.05);
    ellipsoid(B, body, [r, h * 0.15, r], sp, d => ({ ...stratum(d[0] * 30, (u + d[1] * 0.1) * h * 4, seed), alb: 0.5 + d[2] * 0.05 }), [0, -h * (0.12 + u * 0.22), 0]);
  }
  ellipsoid(B, body, [h * 0.2, h * 0.08, h * 0.2], sp, d => ({ mat: M.dark, alb: 0.55 - d[1] * 0.2 }), [0, -h * 0.98, 0]);
};

/** A saguaro: a ribbed column with an arm or two turned up, and a pink bloom on top now and then. */
const saguaro = (B: Builder, ctx: Ctx, at: V3, h: number, rand: () => number) => {
  const sp = ctx.sp(at[2]) * 0.8;
  const body = B.body({ kind: 'cactus', pos: at });
  const rib = (u: number, n: V3) => ({ mat: M.cactus, alb: 0.5 + Math.sin(Math.atan2(n[2], n[0]) * 8) * 0.15 + u * 0.05 });
  tube(B, body, [[0, 0, 0], [0, -h, 0]], () => h * 0.09, sp, rib);
  sphere(B, body, h * 0.09, sp, d => (d[1] > 0 ? null : { mat: M.cactus, alb: 0.6 }), [0, -h, 0]);
  const arms = 1 + Math.floor(rand() * 2);
  for (let a = 0; a < arms; a++) {
    const s = a % 2 ? -1 : 1;
    const y0 = -h * (0.35 + rand() * 0.2);
    const reach = h * 0.22;
    tube(B, body, [[0, y0, 0], [s * reach, y0, 0], [s * reach, y0 - h * 0.3, 0]], () => h * 0.065, sp, rib);
    sphere(B, body, h * 0.065, sp, d => (d[1] > 0 ? null : { mat: M.cactus, alb: 0.6 }), [s * reach, y0 - h * 0.3, 0]);
  }
  if (rand() < 0.6) sphere(B, body, h * 0.05, sp * 0.6, () => ({ mat: M.bloom, alb: 0.75 }), [0, -h * 1.08, 0]);
};

/** A clump of sage or a flowering brush on a ledge. */
const scrub = (B: Builder, ctx: Ctx, at: V3, r: number, bloom: boolean, rand: () => number) => {
  const sp = ctx.sp(at[2]) * 0.8;
  const body = B.body({ kind: 'scrub', pos: at });
  for (let i = 0; i < 3; i++) {
    const c: V3 = [(rand() - 0.5) * r * 1.2, -r * 0.5, (rand() - 0.5) * r * 0.5];
    sphere(B, body, r * (0.5 + rand() * 0.25), sp, d => {
      if (d[1] > 0.4) return null;
      const flower = bloom && hash2(d[0] * 7 + i, d[2] * 7) > 0.82;
      return { mat: flower ? M.bloom : M.sage, alb: 0.5 - d[1] * 0.2 + (flower ? 0.2 : (rand() - 0.5) * 0.2) };
    }, c);
  }
};

/** A phoenix's nest on a ledge: a ring of twigs round a bed of embers that glow. */
const nest = (B: Builder, ctx: Ctx, at: V3, r: number, rand: () => number) => {
  const sp = ctx.sp(at[2]) * 0.7;
  const body = B.body({ kind: 'nest', pos: at, params: [0, 0, 0.3, 0] });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const a2 = a + 0.9 + rand() * 0.6;
    const p0: V3 = [Math.cos(a) * r, -r * 0.15 - rand() * r * 0.25, Math.sin(a) * r * 0.55];
    const p1: V3 = [Math.cos(a2) * r * 0.95, -r * 0.1 - rand() * r * 0.3, Math.sin(a2) * r * 0.5];
    tube(B, body, [p0, p1], () => r * 0.07, sp, (_u, n) => ({ mat: M.twig, alb: 0.45 - n[1] * 0.2 + rand() * 0.15 }));
  }
  ellipsoid(B, body, [r * 0.7, r * 0.12, r * 0.38], sp, () => ({ mat: M.ember, alb: 0.7, flags: F.emissive }), [0, -r * 0.18, 0]);
  B.glowAt([0, -r * 0.3, 0], r * 1.6, [0.7, 0.25, 0.06], body, G.gate | G.flicker, rand());
  for (let i = 0; i < 5; i++) B.glowAt([(rand() - 0.5) * r, -r * 0.3, 0], r * 0.3, [1, 0.55, 0.15], body, G.gate | G.rain, rand(), -r * 3);
  return body;
};

/** The setting sun, low in the gap between the walls, with a long warm glow. */
const sun = (B: Builder, ctx: Ctx) => {
  const z = -2.6 * ctx.f;
  const R = 60 * ctx.s * ctx.k(z);
  const pos = ctx.at(0.72, 120, z);
  const body = B.body({ kind: 'sun', pos, radius: R });
  sphere(B, body, R, ctx.sp(z) * 1.4, d => (d[2] < -0.1 ? null : { mat: M.sun, alb: 0.6 + d[2] * 0.25 - Math.max(0, d[1]) * 0.35, flags: F.emissive }));
  B.glowAt([0, 0, 0], R * 5, [0.5, 0.22, 0.12], body, 0, 0);
  B.glowAt([0, 0, 0], R * 2.4, [0.8, 0.45, 0.2], body, 0, 0.3);
};

/** Embers drifting up the canyon, here and there. */
const embers = (B: Builder, ctx: Ctx) => {
  const { rand, f, pageH, viewH } = ctx;
  const body = B.body({ kind: 'embers', pos: [0, 0, 0] });
  const count = Math.round((pageH / viewH) * 22);
  for (let i = 0; i < count; i++) {
    const z = -(rand() * 0.6) * f;
    const k = ctx.k(z);
    const sx = rand() < 0.5 ? rand() * 0.2 : 0.8 + rand() * 0.2;
    const p = ctx.at(sx, rand() * pageH, z);
    B.glowAt(p, (2.6 + rand() * 1.6) * k, [1, 0.5, 0.15], body, G.flicker | G.rain, rand(), -300 * k);
  }
};

/** Thermals: columns of shimmer rising in the gutters, which the phoenix rides. */
const thermals = (B: Builder, ctx: Ctx, out: Thermal[]) => {
  const { rand, f, pageH, viewH, viewW } = ctx;
  const phone = viewW < 640;
  const count = Math.max(3, Math.round(pageH / 900));
  for (let i = 0; i < count; i++) {
    const z = -(0.1 + rand() * 0.15) * f;
    const right = i % 2 === 0;
    const sx = phone ? 0.5 : right ? 0.86 + rand() * 0.05 : 0.1 + rand() * 0.05;
    const y = viewH * 0.9 + (i / count) * (pageH - viewH * 0.9) + rand() * 200;
    const p = ctx.at(sx, y, z);
    out.push({ x: p[0], y: p[1], z });
    const body = B.body({ kind: 'thermal', pos: p });
    for (let j = 0; j < 22; j++) {
      B.glowAt([(rand() - 0.5) * 50, rand() * 160, (rand() - 0.5) * 30], 6 + rand() * 6, [0.32, 0.16, 0.1], body, G.flicker | G.rain, rand(), -420);
    }
  }
};

// -------------------------------------------------------------------- scene ---

export const buildScene = (viewW: number, viewH: number, pageH: number, seed = 31): CanyonScene => {
  const rand = mulberry(seed);
  const B = new Builder();
  const f = focalFor(viewH);
  const k = (z: number) => (f - z) / f;
  const at = (sx: number, y: number, z: number): V3 => [viewW / 2 + (sx * viewW - viewW / 2) * k(z), y, z];
  const sp = (z: number) => SPACING * k(z);
  const s = Math.min(1.1, Math.max(0.5, viewW / 1400));
  const phone = viewW < 640;
  const ctx: Ctx = { rand, at, k, sp, s, f, viewW, viewH, pageH };

  sun(B, ctx);
  // Walls from the far haze in: each layer reaches a little less far across than the one behind.
  const ledges: Ledge[] = [];
  for (const side of [-1, 1] as const) {
    wall(B, ctx, side, -2.2 * f, phone ? 0.14 : 0.17, { seed: seed + side * 3, far: 2, spacing: 3.2 });
    wall(B, ctx, side, -0.85 * f, phone ? 0.09 : 0.125, { seed: seed + side * 5, far: 1, spacing: 2.4 });
    wall(B, ctx, side, -0.2 * f, phone ? 0.05 : 0.085, { seed: seed + side * 7, far: 0, ledges, spacing: 1.75 });
  }

  // On the near ledges: hoodoos, saguaros, flowering scrub, and the phoenix's nests.
  const nests: CanyonScene['nests'] = [];
  // A nest on the widest ledge in each stretch of the page, below the opening view.
  const nestLedges = new Set<number>();
  for (let y0 = viewH * 0.7; y0 < pageH; y0 += 750) {
    let best = -1;
    ledges.forEach((l, i) => { if (l.p[1] >= y0 && l.p[1] < y0 + 750 && l.w >= 20 && (best < 0 || l.w > ledges[best].w)) best = i; });
    if (best >= 0) nestLedges.add(best);
  }
  ledges.forEach((l, i) => {
    if (l.w < 16) return;
    const kz = k(l.z);
    // Which way is in (towards the open canyon), and a spot partway along the ledge.
    const spot = (u: number): V3 => [l.p[0] + l.out * (u - 0.5) * l.w * 0.8, l.p[1], l.p[2]];
    const r = rand();
    if (nestLedges.has(i)) {
      nests.push({ ledge: i, body: nest(B, ctx, spot(0.6), 22 * s * kz, rand) });
      scrub(B, ctx, spot(0.15), 10 * s * kz, true, rand);
    } else if (r < 0.35) hoodoo(B, ctx, spot(0.5), (60 + rand() * 50) * s * kz, seed + i);
    else if (r < 0.7) saguaro(B, ctx, spot(0.4 + rand() * 0.3), (45 + rand() * 40) * s * kz, rand);
    else scrub(B, ctx, spot(0.5), (12 + rand() * 6) * s * kz, rand() < 0.6, rand);
    if (rand() < 0.5) scrub(B, ctx, spot(rand() * 0.3), (8 + rand() * 5) * s * kz, rand() < 0.5, rand);
  });

  const thermalsOut: Thermal[] = [];
  thermals(B, ctx, thermalsOut);
  embers(B, ctx);
  const life = populateLife(B, { ...ctx, ledges, nests });
  return {
    ...B.pack(),
    focal: f,
    viewW, viewH, pageH,
    ledges, nests, thermals: thermalsOut,
    life,
    events: { nextBurn: 70 + rand() * 40 },
  };
};

// ------------------------------------------------------------------- light ---

/** Runs the world for a frame: the phoenix and the swifts, and the dusk's light (warmed while the phoenix burns). */
export const stepWorld = (scene: CanyonScene, fr: SurfelFrame): WorldLight => {
  if (fr.dt > 0) {
    scene.events.nextBurn -= fr.dt;
    if (scene.events.nextBurn <= 0) { scene.life.wantBurn = true; scene.events.nextBurn = 110 + Math.random() * 60; }
  }
  stepLife(scene, fr.dt, fr as Cam, fr.pointer);
  const depth = Math.max(0, Math.min(1, fr.scrollY / Math.max(1, scene.pageH - fr.viewH)));
  const top = mixHex('#1e1240', '#28164e', depth);
  const bottom = mixHex('#b8466c', '#f2865a', depth);
  const blaze = scene.life.blaze;
  return {
    sun: 1 + blaze * 0.25,
    glow: 1 + blaze * 0.6,
    flash: scene.life.flash,
    gloom: 0,
    tint: [0.07 * blaze, 0.025 * blaze, 0],
    top,
    bottom,
  };
};
