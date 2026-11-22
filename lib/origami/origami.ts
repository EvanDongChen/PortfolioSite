/**
 * The origami page's world: a sea of folded paper seen from slightly above,
 * with paper islands planted with folded pines and blossom, lily pads and
 * lotuses, and paper cranes, frogs and boats that fold themselves up out of
 * flat sheets and unfold again (lib/origami/origamiPaper.ts, origamiLife.ts).
 * Built the way the space and sky pages are (see the pixel-3d skill): every
 * surface is a cloud of surfels with a material and a shade, and
 * `origamiView.ts` turns it into pixel art. Here every surface is a flat
 * paper facet, so each face takes one shade and catches the light on its own.
 *
 * No DOM. Two spaces:
 * - scene space, where things are built and move: X across the page, Y up off
 *   the water, Z down the page; the water is Y = 0.
 * - world space, what the renderer draws: x across, y down the page, z towards
 *   the viewer. A scene point maps to it by a shear (`toWorld`), so up leans up
 *   the screen and towards the viewer: things are seen from slightly above, and
 *   the water lies on z = 0, which scrolls exactly with the content.
 */

import { DISC, V3, cross, focalFor, mulberry, norm } from '../space/space';
import { OrigamiLife, populateLife } from './origamiLife';

export { focalFor };

// ---------------------------------------------------------------- palette ---

export const SHADES = 8;
const hex = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const toHex = (c: number[]) => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mixC = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);

/** A paper's ramp, darkest first: shadows sink towards ink indigo, light warms towards cream. */
const paper = (base: string, shadow = '#1c1d3c', light = '#fff8e6', reach = 0.6) => {
  const b = hex(base);
  const dark = mixC(b.map(v => v * 0.32), hex(shadow), 0.5);
  const lit = mixC(b, hex(light), reach);
  return Array.from({ length: SHADES }, (_, i) => {
    const t = i / (SHADES - 1);
    return toHex(t < 0.62 ? mixC(dark, b, t / 0.62) : mixC(b, lit, (t - 0.62) / 0.38));
  });
};

/** Material ramps: one per colour of paper. */
export const RAMPS: string[][] = [
  /* 0 cream     */ paper('#eadfc6', '#3a3450', '#fffdf6', 0.75),
  /* 1 vermilion */ paper('#e0432f'),
  /* 2 pink      */ paper('#ef86a6'),
  /* 3 gold      */ paper('#f0b22e'),
  /* 4 teal      */ paper('#26a596'),
  /* 5 sky       */ paper('#4d8fd8'),
  /* 6 leaf      */ paper('#5cab45'),
  /* 7 lime      */ paper('#93c83c'),
  /* 8 indigo    */ paper('#3e4ea6'),
  /* 9 violet    */ paper('#9060c8'),
  /* 10 orange   */ paper('#f27a2c'),
  /* 11 pine     */ paper('#2e7c56'),
  /* 12 sand     */ paper('#e6c78c', '#4a3a48'),
  /* 13 stone    */ paper('#9ea2b6'),
  /* 14 snow     */ paper('#f2f4fa', '#4a5478', '#ffffff', 0.8),
  /* 15 lily     */ paper('#45a964'),
  /* 16 lotus    */ paper('#f6a2c2'),
  /* 17 bark     */ paper('#8c5a3c'),
  /* 18 ink      */ paper('#2a2838', '#0c0c18', '#6a6880', 0.4),
  /* 19 maple    */ paper('#d8402c', '#2a1430'),
  /* 20 moss     */ paper('#3e9450'),
];
export const M = {
  cream: 0, vermilion: 1, pink: 2, gold: 3, teal: 4, sky: 5, leaf: 6, lime: 7, indigo: 8, violet: 9, orange: 10,
  pine: 11, sand: 12, stone: 13, snow: 14, lily: 15, lotus: 16, bark: 17, ink: 18, maple: 19, moss: 20,
} as const;
/** A surfel's material carries its paper's back too: front + back * 32. */
export const BACK = 32;

/** The water: folded blue paper, darkest first. */
export const WATER = ['#1b3768', '#204a84', '#285e9c', '#3374b2', '#438bc4', '#5ba3d2', '#7dbedf', '#a9d8e9', '#d6eef2'];

/** Surfel flags. */
export const F = {
  /** Paper: the back of a facet shows its back colour rather than being culled. */
  twoSided: 2,
} as const;

/** Floats per surfel: x y z, nx ny nz, radius, material, albedo, object, flags. */
export const SOLID_STRIDE = 11;
/** Texels per body: three rows of a 3x4 matrix, then its state. */
export const OBJ_TEXELS = 4;
/** The body texture wraps into rows this many texels wide. */
export const TEX_W = 1024;
/** Surfel spacing on screen, CSS px. */
export const SPACING = 2.6;

// --------------------------------------------------------------- the shear ---

/** How far up (scene +Y) leans: up the screen by this much, towards the viewer by the other. */
export const UP_Y = -0.78;
export const UP_Z = 0.63;
/** A scene point in world space. */
export const toWorld = (p: V3): V3 => [p[0], p[2] + UP_Y * p[1], UP_Z * p[1]];
/** The shear as a row-major matrix (world = SH . scene). */
export const SH = [1, 0, 0, 0, UP_Y, 1, 0, UP_Z, 0];

export const mul3 = (a: number[], b: number[]) => {
  const o = new Array(9);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
  return o;
};

/** Writes body `i`'s transform: world = m . local + c, with `m` row-major. */
export const setBody = (pose: Float32Array, i: number, m: ArrayLike<number>, c: ArrayLike<number>, state = 0) => {
  const o = i * OBJ_TEXELS * 4;
  pose[o] = m[0]; pose[o + 1] = m[1]; pose[o + 2] = m[2]; pose[o + 3] = c[0];
  pose[o + 4] = m[3]; pose[o + 5] = m[4]; pose[o + 6] = m[5]; pose[o + 7] = c[1];
  pose[o + 8] = m[6]; pose[o + 9] = m[7]; pose[o + 10] = m[8]; pose[o + 11] = c[2];
  pose[o + 12] = state; pose[o + 13] = 0; pose[o + 14] = 0; pose[o + 15] = 0;
};
/** Parks a body far behind the far plane, so none of it is drawn. */
export const hideBody = (pose: Float32Array, i: number) => setBody(pose, i, [1, 0, 0, 0, 1, 0, 0, 0, 1], [0, 0, -1e7]);

// ---------------------------------------------------------------- building ---

export class Builder {
  solid: number[] = [];
  bodies = 0;
  body() { return this.bodies++; }
  surfel(p: V3, n: V3, r: number, mat: number, alb: number, obj: number, flags = 0) {
    this.solid.push(p[0], p[1], p[2], n[0], n[1], n[2], r, mat, alb, obj, flags);
  }
}

/**
 * Covers a flat triangle with surfels: the centres of the small triangles
 * it divides into, `n` to an edge. `pts` are in the body's own frame, and `len`
 * is how long its longest edge is on screen, which sets `n`.
 */
export const fillTri = (B: Builder, obj: number, a: V3, b: V3, c: V3, n: V3, len: number, mat: number, alb: number, flags = 0, sp = SPACING) => {
  const k = Math.max(1, Math.ceil(len / sp));
  const r = Math.max(sp, len / k) * DISC;
  const at = (u: number, v: number): V3 => [a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v, a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v];
  for (let i = 0; i < k; i++) {
    for (let j = 0; i + j < k; j++) {
      B.surfel(at((i + 1 / 3) / k, (j + 1 / 3) / k), n, r, mat, alb, obj, flags);
      if (i + j < k - 1) B.surfel(at((i + 2 / 3) / k, (j + 2 / 3) / k), n, r, mat, alb, obj, flags);
    }
  }
};

/**
 * Covers a flat triangle of scenery (corners in scene space) with about one
 * surfel per `sp` square as drawn: rows running parallel to its longest edge,
 * so slivers (reeds, petals) get only as many as their area needs.
 */
const fillFlat = (B: Builder, obj: number, a: V3, b: V3, c: V3, n: V3, mat: number, alb: number, flags = 0, sp = SCENERY_SP) => {
  const W = [toWorld(a), toWorld(b), toWorld(c)];
  const P = [a, b, c];
  const len = [dist(W[0], W[1]), dist(W[1], W[2]), dist(W[2], W[0])];
  const e = len.indexOf(Math.max(...len));
  const p0 = P[e], p1 = P[(e + 1) % 3], apex = P[(e + 2) % 3];
  const base = len[e];
  const w0 = W[e], w1 = W[(e + 1) % 3], wa = W[(e + 2) % 3];
  const cr = cross(sub(w1, w0), sub(wa, w0));
  const h = Math.hypot(cr[0], cr[1], cr[2]) / Math.max(base, 1e-6);
  const rows = Math.max(1, Math.ceil(h / sp));
  const r = Math.max(sp * DISC, Math.min(h / rows, sp) * DISC);
  for (let i = 0; i < rows; i++) {
    const t = (i + 0.5) / rows;
    // This row runs from the base's ends towards the apex, `t` of the way up.
    const s0: V3 = [p0[0] + (apex[0] - p0[0]) * t, p0[1] + (apex[1] - p0[1]) * t, p0[2] + (apex[2] - p0[2]) * t];
    const s1: V3 = [p1[0] + (apex[0] - p1[0]) * t, p1[1] + (apex[1] - p1[1]) * t, p1[2] + (apex[2] - p1[2]) * t];
    const k = Math.max(1, Math.ceil((base * (1 - t)) / sp));
    for (let j = 0; j < k; j++) {
      const u = (j + 0.5) / k;
      B.surfel([s0[0] + (s1[0] - s0[0]) * u, s0[1] + (s1[1] - s0[1]) * u, s0[2] + (s1[2] - s0[2]) * u], n, Math.max(r, Math.min(sp, (base * (1 - t)) / k) * DISC), mat, alb, obj, flags);
    }
  }
};
/** Scenery's surfel spacing, CSS px: it holds still, so a little coarser than the paper creatures. */
const SCENERY_SP = 3.2;

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * A facet of scenery, in scene space, on the scenery body (whose transform is the
 * shear). Its face points away from `inside` if given, else by its winding.
 */
const facet = (B: Builder, obj: number, a: V3, b: V3, c: V3, mat: number, alb: number, inside?: V3, flags = 0) => {
  let n = norm(cross(sub(b, a), sub(c, a)));
  if (inside) {
    const m: V3 = [(a[0] + b[0] + c[0]) / 3 - inside[0], (a[1] + b[1] + c[1]) / 3 - inside[1], (a[2] + b[2] + c[2]) / 3 - inside[2]];
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) n = [-n[0], -n[1], -n[2]];
  }
  fillFlat(B, obj, a, b, c, n, mat, alb, flags);
};

// ----------------------------------------------------------------- scenery ---

export interface Island {
  /** Centre on the water, scene X and Z, and its radius there. */
  x: number; z: number; r: number;
}
export interface Pad {
  body: number;
  x: number; z: number; r: number;
  /** How far it's pressed into the water (a frog landing), easing back. */
  dip: number;
  /** Which way the breeze tipped it (0: a frog's landing). */
  tilt?: number;
  /** A frog sits on it. */
  taken: boolean;
  lotus: boolean;
  seed: number;
}

interface Ctx { rand: () => number; B: Builder; scenery: number }

/** A folded pine: tiers of five-sided paper cones, narrowing upward. */
const pine = (ctx: Ctx, base: V3, h: number) => {
  const { B, rand, scenery } = ctx;
  const tiers = 3;
  const turn = rand() * Math.PI;
  for (let t = 0; t < tiers; t++) {
    const r = h * (0.36 - t * 0.085);
    const y0 = base[1] + h * (0.12 + t * 0.24);
    const apex: V3 = [base[0], y0 + h * 0.36, base[2]];
    const ring: V3[] = [];
    for (let i = 0; i < 5; i++) {
      const a = turn + t * 0.6 + (i / 5) * Math.PI * 2;
      ring.push([base[0] + Math.cos(a) * r, y0, base[2] + Math.sin(a) * r]);
    }
    const mid: V3 = [base[0], y0 + h * 0.1, base[2]];
    for (let i = 0; i < 5; i++) facet(B, scenery, ring[i], ring[(i + 1) % 5], apex, M.pine, 0.45 + rand() * 0.12, mid);
  }
};

/** A round paper tree: a faceted ball (an octahedron, pinched) on a short trunk, in blossom pink, maple red or leaf green. */
const roundTree = (ctx: Ctx, base: V3, h: number, mat: number) => {
  const { B, rand, scenery } = ctx;
  // The trunk: three facets of a thin pyramid.
  const tr = h * 0.07;
  const top: V3 = [base[0], base[1] + h * 0.45, base[2]];
  const feet: V3[] = [0, 1, 2].map(i => [base[0] + Math.cos(i * 2.1) * tr, base[1], base[2] + Math.sin(i * 2.1) * tr] as V3);
  for (let i = 0; i < 3; i++) facet(B, scenery, feet[i], feet[(i + 1) % 3], top, M.bark, 0.5, [base[0], base[1] + h * 0.1, base[2]]);
  const c: V3 = [base[0], base[1] + h * 0.62, base[2]];
  const R = h * 0.34;
  const turn = rand() * Math.PI;
  const eq: V3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = turn + (i / 6) * Math.PI * 2;
    eq.push([c[0] + Math.cos(a) * R, c[1] + (i % 2 ? 0.12 : -0.12) * R, c[2] + Math.sin(a) * R * 0.9]);
  }
  const up: V3 = [c[0], c[1] + R * 0.95, c[2]], down: V3 = [c[0], c[1] - R * 0.7, c[2]];
  for (let i = 0; i < 6; i++) {
    facet(B, scenery, eq[i], eq[(i + 1) % 6], up, mat, 0.45 + rand() * 0.15, c);
    facet(B, scenery, eq[i], eq[(i + 1) % 6], down, mat, 0.4 + rand() * 0.1, c);
  }
};

/** A little paper rock: a squat, lopsided pyramid. */
const rock = (ctx: Ctx, base: V3, r: number) => {
  const { B, rand, scenery } = ctx;
  const ring: V3[] = [];
  for (let i = 0; i < 4; i++) {
    const a = rand() * 0.5 + (i / 4) * Math.PI * 2;
    ring.push([base[0] + Math.cos(a) * r * (0.8 + rand() * 0.4), base[1], base[2] + Math.sin(a) * r * (0.8 + rand() * 0.4)]);
  }
  const apex: V3 = [base[0] + (rand() - 0.5) * r * 0.5, base[1] + r * (0.7 + rand() * 0.5), base[2] + (rand() - 0.5) * r * 0.5];
  for (let i = 0; i < 4; i++) facet(B, scenery, ring[i], ring[(i + 1) % 4], apex, M.stone, 0.45 + rand() * 0.15, [base[0], base[1] + r * 0.2, base[2]]);
};

/**
 * A paper island: a low faceted hill rising from a sandy shore, in rings of
 * folds, planted with pines and round trees, a mountain with a snowy peak on
 * the bigger ones, rocks along the shore.
 */
const island = (ctx: Ctx, x: number, z: number, R: number, mountain: boolean): Island => {
  const { B, rand, scenery } = ctx;
  const K = 9;
  const turn = rand() * Math.PI * 2;
  const radii = Array.from({ length: K }, () => 0.82 + rand() * 0.36);
  const ringAt = (scale: number, y: number, shift: number): V3[] => radii.map((rr, i) => {
    const a = turn + ((i + shift) / K) * Math.PI * 2;
    const r = R * scale * (scale > 0.5 ? rr : 0.5 + rr * 0.5);
    return [x + Math.cos(a) * r, y, z + Math.sin(a) * r * 0.85];
  });
  const water = ringAt(1, -2, 0);
  const shore = ringAt(0.9, R * 0.05, 0);
  const mid = ringAt(0.62, R * 0.22, 0.5);
  const crown = ringAt(0.3, R * 0.34, 0);
  const inside: V3 = [x, -R * 0.2, z];
  const band = (lo: V3[], hi: V3[], mat: number, shifted: boolean, alb: number) => {
    for (let i = 0; i < K; i++) {
      const j = (i + 1) % K;
      if (shifted) {
        facet(B, scenery, lo[i], lo[j], hi[i], mat, alb + (rand() - 0.5) * 0.16, inside);
        facet(B, scenery, hi[i], lo[j], hi[j], mat, alb + (rand() - 0.5) * 0.16, inside);
      } else {
        facet(B, scenery, lo[i], lo[j], hi[j], mat, alb + (rand() - 0.5) * 0.16, inside);
        facet(B, scenery, lo[i], hi[j], hi[i], mat, alb + (rand() - 0.5) * 0.16, inside);
      }
    }
  };
  band(water, shore, M.sand, false, 0.55);
  band(shore, mid, M.leaf, true, 0.5);
  band(mid, crown, M.moss, false, 0.5);
  const peak: V3 = [x + (rand() - 0.5) * R * 0.1, R * 0.42, z + (rand() - 0.5) * R * 0.1];
  for (let i = 0; i < K; i++) facet(B, scenery, crown[i], crown[(i + 1) % K], peak, M.moss, 0.5 + (rand() - 0.5) * 0.16, inside);

  // A mountain on the bigger ones: a tall faceted cone with a cap of snow.
  if (mountain) {
    const mc: V3 = [x + (rand() - 0.5) * R * 0.2, R * 0.3, z - R * 0.12];
    const mr = R * 0.42, mh = R * 0.95;
    const n = 6;
    const t0 = rand() * Math.PI;
    const foot: V3[] = Array.from({ length: n }, (_, i) => { const a = t0 + (i / n) * Math.PI * 2; return [mc[0] + Math.cos(a) * mr * (0.85 + rand() * 0.3), mc[1] - R * 0.08, mc[2] + Math.sin(a) * mr * 0.8] as V3; });
    const top: V3 = [mc[0], mc[1] + mh, mc[2]];
    const snowLine = 0.55;
    const at = (p: V3, u: number): V3 => [p[0] + (top[0] - p[0]) * u, p[1] + (top[1] - p[1]) * u, p[2] + (top[2] - p[2]) * u];
    for (let i = 0; i < n; i++) {
      const a = foot[i], b = foot[(i + 1) % n];
      // Each side is a rock band below and a snow cap above, with a zig in the snow line.
      const a2 = at(a, snowLine + (i % 2 ? 0.08 : -0.04)), b2 = at(b, snowLine + ((i + 1) % 2 ? 0.08 : -0.04));
      facet(B, scenery, a, b, b2, M.stone, 0.5 + (rand() - 0.5) * 0.12, mc);
      facet(B, scenery, a, b2, a2, M.stone, 0.5 + (rand() - 0.5) * 0.12, mc);
      facet(B, scenery, a2, b2, top, M.snow, 0.55, mc);
    }
  }

  // Trees on the slopes: mostly pines, with a round tree or two in blossom or autumn.
  const trees = Math.round(R / 22) + 2;
  for (let i = 0; i < trees; i++) {
    const a = rand() * Math.PI * 2;
    const u = 0.3 + rand() * 0.42;
    const tx = x + Math.cos(a) * R * u, tz = z + Math.sin(a) * R * u * 0.85;
    if (mountain && Math.hypot(tx - x, tz - (z - R * 0.12)) < R * 0.4) continue;
    const ty = R * (0.34 - u * 0.3);
    const h = (26 + rand() * 18) * (R / 110);
    if (rand() < 0.68) pine(ctx, [tx, ty, tz], h * 1.25);
    else roundTree(ctx, [tx, ty, tz], h, [M.pink, M.maple, M.leaf, M.gold][Math.floor(rand() * 4)]);
  }
  for (let i = 0; i < 4; i++) {
    const a = rand() * Math.PI * 2;
    rock(ctx, [x + Math.cos(a) * R * 0.92, 0, z + Math.sin(a) * R * 0.8], 6 + rand() * 6);
  }
  return { x, z, r: R };
};

/**
 * A lily pad, its own body so it can bob and dip: a fan of facets raised a touch
 * at the middle, with a notch cut out, alternating two greens. Some carry a
 * folded lotus: two rings of creased petals round a gold heart.
 */
const pad = (ctx: Ctx, x: number, z: number, r: number, lotus: boolean): Pad => {
  const { B, rand } = ctx;
  const body = B.body();
  const n = 9;
  const turn = rand() * Math.PI * 2;
  const centre: V3 = [0, r * 0.07, 0];
  for (let i = 0; i < n; i++) {
    if (i === 0) continue;
    const a0 = turn + (i / n) * Math.PI * 2, a1 = turn + ((i + 1) / n) * Math.PI * 2;
    const p0: V3 = [Math.cos(a0) * r, 0, Math.sin(a0) * r], p1: V3 = [Math.cos(a1) * r, 0, Math.sin(a1) * r];
    facet(B, body, p0, p1, centre, M.lily, i % 2 ? 0.62 : 0.42, [0, -5, 0]);
  }
  if (lotus) {
    const heart: V3 = [0, r * 0.3, 0];
    const petals = (count: number, len: number, lift: number, wide: number, mat: number, shift: number) => {
      for (let i = 0; i < count; i++) {
        const a = turn + ((i + shift) / count) * Math.PI * 2;
        const dir: V3 = [Math.cos(a), 0, Math.sin(a)], side: V3 = [-Math.sin(a), 0, Math.cos(a)];
        const root: V3 = [dir[0] * len * 0.15, r * 0.12, dir[2] * len * 0.15];
        const tip: V3 = [dir[0] * len, r * 0.12 + lift, dir[2] * len];
        const midL: V3 = [dir[0] * len * 0.55 + side[0] * wide, r * 0.12 + lift * 0.45, dir[2] * len * 0.55 + side[2] * wide];
        const midR: V3 = [dir[0] * len * 0.55 - side[0] * wide, r * 0.12 + lift * 0.45, dir[2] * len * 0.55 - side[2] * wide];
        // Two facets meeting at a crease down the petal's middle, raised a little, so they catch the light apart.
        const crease: V3 = [dir[0] * len * 0.55, r * 0.12 + lift * 0.62, dir[2] * len * 0.55];
        facet(B, body, root, crease, midL, mat, 0.55, [0, -5, 0], F.twoSided);
        facet(B, body, crease, tip, midL, mat, 0.55, [0, -5, 0], F.twoSided);
        facet(B, body, root, midR, crease, mat, 0.5, [0, -5, 0], F.twoSided);
        facet(B, body, crease, midR, tip, mat, 0.5, [0, -5, 0], F.twoSided);
      }
    };
    petals(8, r * 0.95, r * 0.55, r * 0.3, M.lotus + BACK * M.cream, 0);
    petals(6, r * 0.6, r * 0.85, r * 0.2, M.cream + BACK * M.lotus, 0.5);
    const g = r * 0.14;
    for (let i = 0; i < 4; i++) {
      const a = turn + (i / 4) * Math.PI * 2;
      facet(B, body, [Math.cos(a) * g, r * 0.2, Math.sin(a) * g], [Math.cos(a + 1.57) * g, r * 0.2, Math.sin(a + 1.57) * g], heart, M.gold, 0.6, [0, 0, 0]);
    }
  }
  return { body, x, z, r, dip: 0, taken: false, lotus, seed: rand() * 100 };
};

/** Paper reeds by a shore: tall, thin, creased blades in a clump. */
const reeds = (ctx: Ctx, x: number, z: number) => {
  const { B, rand, scenery } = ctx;
  const n = 4 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const bx = x + (rand() - 0.5) * 22, bz = z + (rand() - 0.5) * 12;
    const h = 26 + rand() * 26;
    const lean = (rand() - 0.5) * 12;
    const w = 2.6;
    const tip: V3 = [bx + lean, h, bz];
    const mat = rand() < 0.5 ? M.leaf : M.lime;
    facet(B, scenery, [bx - w, 0, bz], [bx, 0, bz + w * 0.6], tip, mat, 0.45, undefined, F.twoSided);
    facet(B, scenery, [bx, 0, bz + w * 0.6], [bx + w, 0, bz], tip, mat, 0.6, undefined, F.twoSided);
  }
};

// --------------------------------------------------------------- the scene ---

export interface OrigamiScene {
  solid: Float32Array;
  solidCount: number;
  /** Every body's transform, OBJ_TEXELS RGBA texels each, as the shader reads them. */
  pose: Float32Array;
  bodyCount: number;
  focal: number;
  viewW: number;
  viewH: number;
  pageH: number;
  islands: Island[];
  pads: Pad[];
  life: OrigamiLife;
}

/** Room taken by something on the water, for placing the next. */
interface Spot { x: number; z: number; r: number }

/**
 * Builds the whole scene for a viewport `viewW` x `viewH` over a page `pageH` tall.
 * Positions depend on all three, so it is rebuilt when they change much.
 */
export const buildScene = (viewW: number, viewH: number, pageH: number, seed = 7): OrigamiScene => {
  const rand = mulberry(seed);
  const B = new Builder();
  const f = focalFor(viewH);
  const phone = viewW < 640;
  const s = Math.min(1.1, Math.max(0.6, viewW / 1400));
  const scenery = B.body();
  const ctx: Ctx = { rand, B, scenery };
  const taken: Spot[] = [];
  const free = (x: number, z: number, r: number, pad = 10) => taken.every(o => Math.hypot(o.x - x, o.z - z) > o.r + r + pad);
  // The hero's words fill the opening view's left and middle: no islands there.
  const heroClear = (x: number, z: number, r: number) => !(z - r < viewH * 0.92 && x - r < viewW * (phone ? 1 : 0.68));
  // The cards cover the middle of the page; islands live in the gutters and reach in behind the cards a little.
  const gutter = Math.max(60, (viewW - 900) / 2);

  const islands: Island[] = [];
  const step = phone ? 900 : 640;
  const count = Math.max(2, Math.floor((pageH - viewH * 0.5) / step) + 1);
  for (let i = 0; i < count; i++) {
    const right = i % 2 === 0;
    for (let tries = 0; tries < 16; tries++) {
      const R = (phone ? 70 : 95 + rand() * 45) * s;
      const x = right ? viewW - gutter * (0.45 + rand() * 0.25) : gutter * (0.45 + rand() * 0.25);
      const z = viewH * 0.55 + i * step + (rand() - 0.5) * 240 + tries * 25;
      if (z > pageH - 80) break;
      if ((!free(x, z, R, 30) || !heroClear(x, z, R)) && tries < 15) continue;
      taken.push({ x, z, r: R * 1.1 });
      const isl = island(ctx, x, z, R, i % 3 === 1 || (R > 120 && rand() < 0.5));
      islands.push(isl);
      // Reeds along its shore.
      for (let k = 0; k < 2; k++) {
        const a = rand() * Math.PI * 2;
        reeds(ctx, x + Math.cos(a) * R * 1.05, z + Math.sin(a) * R * 0.92);
      }
      break;
    }
  }

  // Lily pads in clusters: in the gutters, beside islands, and the odd one out in open water.
  const pads: Pad[] = [];
  const clusters = Math.round(pageH / (phone ? 420 : 320));
  for (let i = 0; i < clusters; i++) {
    const right = rand() < 0.5;
    let cx = right ? viewW - gutter * (0.2 + rand() * 0.7) : gutter * (0.2 + rand() * 0.7);
    if (phone || rand() < 0.15) cx = viewW * (0.1 + rand() * 0.8);
    const cz = viewH * 0.3 + rand() * (pageH - viewH * 0.3);
    const n = 3 + Math.floor(rand() * 5);
    for (let k = 0; k < n; k++) {
      const r = (13 + rand() * 13) * s;
      const x = cx + (rand() - 0.5) * 110 * s, z = cz + (rand() - 0.5) * 80 * s;
      if (x < r || x > viewW - r || !free(x, z, r, 3) || !heroClear(x, z, r * 0.5)) continue;
      taken.push({ x, z, r });
      pads.push(pad(ctx, x, z, r, rand() < 0.3));
    }
  }

  const life = populateLife(B, { rand, viewW, viewH, pageH, phone, s, islands, pads, gutter });

  const bodyCount = B.bodies;
  const rows = Math.ceil((bodyCount * OBJ_TEXELS) / TEX_W);
  const pose = new Float32Array(Math.max(1, rows) * TEX_W * 4);
  setBody(pose, scenery, SH, [0, 0, 0]);
  for (const p of pads) setBody(pose, p.body, SH, toWorld([p.x, 0, p.z]));
  for (let i = 0; i < bodyCount; i++) if (i !== scenery && !pads.some(p => p.body === i)) hideBody(pose, i);

  return {
    solid: new Float32Array(B.solid),
    solidCount: B.solid.length / SOLID_STRIDE,
    pose,
    bodyCount,
    focal: f,
    viewW, viewH, pageH,
    islands,
    pads,
    life,
  };
};

// ------------------------------------------------------------------ camera ---

/** The camera, as the view draws with it. */
export interface OrigamiCamera { viewW: number; viewH: number; scrollY: number; offX: number; offY: number }

/** Where a world point lands in the window, in CSS pixels. */
export const toScreen = (scene: OrigamiScene, cam: OrigamiCamera, w: V3): [number, number] => {
  const sc = scene.focal / (scene.focal - w[2]);
  return [cam.viewW / 2 + (w[0] - cam.viewW / 2 - cam.offX) * sc + cam.offX, cam.viewH / 2 + (w[1] - cam.scrollY - cam.viewH / 2 - cam.offY) * sc + cam.offY];
};

export const hexRgb = (h: string) => hex(h).map(v => v / 255);
