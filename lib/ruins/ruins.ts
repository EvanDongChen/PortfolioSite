/**
 * The phoenix's world: temple ruins in a jungle at twilight. Down both
 * gutters, stepped temples and giant carved stone faces rise out of mounds
 * of canopy, mossy and hung with vines, their terraces planted with ferns,
 * banana plants, bromeliads, flowering bushes and palms; some temples keep a
 * fire altar on top. Behind them, misty ruins and canopy fade into the haze
 * under a low sun.
 *
 * Every plant is its own body and can burn (lib/ruins/ruinsLife.ts): the
 * phoenix sets them alight as it passes, the char climbs them from the
 * ground up with a glowing edge (`F.char`, drawn by lib/surfelView.ts),
 * smoke rises, and later they sprout again and grow back.
 *
 * No DOM. Coordinates are CSS pixels: x across the page, y down it, z towards
 * the viewer; the plane z = 0 scrolls exactly with the content. Up is -y.
 */

import {
  Builder, Cam, Disc, F, G, SPACING, SceneBase, V3, add, cross, ellipsoid, fbm, focalFor, hash2, mulberry, norm, scl, screenClearance, sphere, tube,
} from '../surfelKit';
import { mixHex, ViewConfig, WorldLight, SurfelFrame } from '../surfelView';
import { RuinsLife, populateLife, stepLife } from './ruinsLife';

// ---------------------------------------------------------------- palette ---

/** Material ramps, darkest first: twilight, so shadows go teal and violet and the light is warm. */
export const RAMPS: string[][] = [
  /* 0 stone    */ ['#1a2228', '#2a3434', '#40483e', '#5e6450', '#828262', '#a8a07a'],
  /* 1 moss     */ ['#0e2222', '#143428', '#1e4a2c', '#2e6430', '#4a8034', '#74a03e'],
  /* 2 leaf     */ ['#08201e', '#0c3024', '#12442a', '#1c5c30', '#2c7834', '#4a963a'],
  /* 3 lime     */ ['#12301e', '#1c4824', '#2c642a', '#44822e', '#68a234', '#9cc244'],
  /* 4 frond    */ ['#0a2a26', '#10402e', '#1a5a34', '#28783a', '#3e9840', '#64b44a'],
  /* 5 vine     */ ['#0c221c', '#123222', '#1a4628', '#265c2c', '#367632', '#52923a'],
  /* 6 bark     */ ['#1a1418', '#2a1e1e', '#3c2a24', '#50382a', '#664832', '#7e5a3c'],
  /* 7 red      */ ['#3a0a18', '#661022', '#a01c24', '#d43a26', '#f6622e', '#ff9a4a'],
  /* 8 pink     */ ['#3e1032', '#6a1a4c', '#a02c6a', '#d84c8c', '#f67cb0', '#ffb4d4'],
  /* 9 yellow   */ ['#4a3008', '#7a520c', '#b07e12', '#e0ac1e', '#f8d040', '#fff08a'],
  /* 10 crimson */ ['#3a0a1e', '#6a1024', '#a81c24', '#e03a22', '#ff6a28', '#ff9e48'],
  /* 11 gold    */ ['#5a2a08', '#8a4a0a', '#c07a10', '#f0aa20', '#ffd040', '#fff090'],
  /* 12 flame   */ ['#e83a10', '#ff6a18', '#ff9a28', '#ffc848', '#fff090', '#ffffff'],
  /* 13 char    */ ['#0c0a0c', '#161214', '#201a1a', '#2c2422', '#3a302c', '#4a3e38'],
  /* 14 ember   */ ['#5a0a08', '#8a1a0a', '#c03a0e', '#f06a1a', '#ffa030', '#ffd870'],
  /* 15 ink     */ ['#060a0c', '#0a1012', '#0e1618', '#141c1e', '#1a2426', '#202c2e'],
  /* 16 sun     */ ['#ff8a40', '#ffa04c', '#ffb85e', '#ffcc78', '#ffe09c', '#fff4c8'],
  /* 17 haze    */ ['#1c3a44', '#244650', '#2e525a', '#3a5e64', '#486a6c', '#587874'],
  /* 18 farhaze */ ['#34545c', '#3e5e64', '#4a686c', '#567274', '#647c7c', '#748884'],
  /* 19 blue    */ ['#0a1a48', '#10287a', '#1a3eaa', '#2a5ed4', '#4a86ec', '#82b4f8'],
  /* 20 face    */ ['#2a2a2a', '#4a4440', '#706458', '#988a72', '#bcae8c', '#e2d6b0'],
  /* 21 ash     */ ['#1a1418', '#2a2226', '#3c3236', '#504448', '#68585a', '#80706e'],
  /* 22 jade    */ ['#0a2a2e', '#0e4440', '#146054', '#1e8068', '#34a080', '#68c4a0'],
];
export const M = {
  stone: 0, moss: 1, leaf: 2, lime: 3, frond: 4, vine: 5, bark: 6, red: 7, pink: 8, yellow: 9, crimson: 10, gold: 11,
  flame: 12, char: 13, ember: 14, ink: 15, sun: 16, haze: 17, farhaze: 18, blue: 19, face: 20, ash: 21, jade: 22,
} as const;

/** What open sky and its glows snap to: twilight, teal overhead to a warm haze low down, then fire, mist and smoke. */
export const PALETTE = [
  '#0a1824', '#0e2030', '#12283a', '#183246', '#1e3e50', '#284c5a', '#345c64', '#466c6a', '#5e7c6e', '#7c8c70', '#a09a70', '#c4a670', '#e2b672', '#f4cc84',
  // Fire and its light.
  '#c03a0e', '#ff5a1e', '#ff8a28', '#ffb03a', '#ffd860', '#fff0a8', '#ffffff',
  // Mist.
  '#9ab4a8', '#c4d4c4',
  // Smoke.
  '#2c2a2c', '#4a4644', '#6e6862',
];
export const PLAIN = 14;

/** The low sun, up and to the right, warm and well towards the viewer. */
const SUN_DIR = (() => { const v = [0.45, -0.6, 0.65]; const l = Math.hypot(...v); return v.map(c => c / l); })();

export const CONFIG: ViewConfig = {
  ramps: RAMPS,
  palette: PALETTE,
  plainCount: PLAIN,
  paintFrom: PALETTE.length - 3,
  sunDir: SUN_DIR,
  ambient: 0.22,
  bounce: 0.15,
  gloomColour: [0.06, 0.08, 0.08],
  noEdge: [M.sun, M.flame, M.ember],
  charMat: M.char,
  emberMat: M.ember,
};

// ---------------------------------------------------------------- objects ---

export type PlantKind = 'crown' | 'fern' | 'banana' | 'bromeliad' | 'bush' | 'vine' | 'palm';

/** A plant that can burn: its body, the smoke above it, where it stands, how big it is, and whether it flowers. */
export interface Plant {
  kind: PlantKind;
  body: number;
  smoke: number;
  /** Its flames: tongues of fire over its front and top, shown (and flickered) while it burns. */
  flame: number;
  /** The foot of the plant, in the world. */
  base: V3;
  /** Its middle, for nearness. */
  mid: V3;
  r: number;
  h: number;
  flowers: boolean;
}

/** A fire altar on a temple's top: the phoenix circles over it and is reborn from it. */
export interface Altar { body: number; top: V3 }

export interface RuinsEvents {
  /** Seconds until the phoenix next burns away on its own. */
  nextBurn: number;
}

export interface RuinsScene extends SceneBase {
  plants: Plant[];
  altars: Altar[];
  /** Where macaws can sit. */
  perches: V3[];
  life: RuinsLife;
  events: RuinsEvents;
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

// --------------------------------------------------------------- building ---

/**
 * The faces of a box seen from in front (its front, top and the side towards the
 * middle of the page; back and bottom are never seen), centred at `c` with size
 * `sz`, coloured by `look(face, u, v)` where u, v run 0 to 1 across the face.
 */
const box = (B: Builder, body: number, c: V3, sz: V3, sp: number, look: (face: 'front' | 'top' | 'side', u: number, v: number, p: V3) => { mat: number; alb: number; flags?: number }, sides: number[] = [-1, 1]) => {
  const [w, h, d] = sz;
  const step = sp * 0.85;
  // Front (+z).
  for (let y = 0; y <= h; y += step) for (let x = 0; x <= w; x += step) {
    const p: V3 = [c[0] - w / 2 + x, c[1] - h / 2 + y, c[2] + d / 2];
    const l = look('front', x / w, y / h, p);
    B.surfel(p, [0, 0, 1], sp * 0.95, l.mat, l.alb, body, l.flags ?? 0);
  }
  // Top (-y).
  for (let z = 0; z <= d; z += step) for (let x = 0; x <= w; x += step) {
    const p: V3 = [c[0] - w / 2 + x, c[1] - h / 2, c[2] - d / 2 + z];
    const l = look('top', x / w, z / d, p);
    B.surfel(p, [0, -1, 0], sp * 0.95, l.mat, l.alb, body, l.flags ?? 0);
  }
  // Sides.
  for (const sx of sides) for (let y = 0; y <= h; y += step) for (let z = 0; z <= d; z += step * 1.2) {
    const p: V3 = [c[0] + sx * w / 2, c[1] - h / 2 + y, c[2] - d / 2 + z];
    const l = look('side', z / d, y / h, p);
    B.surfel(p, [sx, 0, 0], sp * 1.1, l.mat, l.alb, body, l.flags ?? 0);
  }
};

/** Weathered stone laid in courses of blocks, with moss creeping over it (more on tops). */
const stoneLook = (seed: number, blockW: number, blockH: number, glyphs = false) => (face: 'front' | 'top' | 'side', u: number, v: number, p: V3) => {
  const mossy = fbm(p[0] * 0.02, p[1] * 0.02, p[2] * 0.02, seed, 3);
  if (face === 'top' && mossy > 0.32) return { mat: M.moss, alb: 0.55 + (mossy - 0.5) * 0.6 };
  if (mossy > 0.62) return { mat: M.moss, alb: 0.45 + (mossy - 0.6) };
  const row = Math.floor(p[1] / blockH);
  const bx = (p[0] + (row % 2) * blockW * 0.5) / blockW;
  const seam = (bx - Math.floor(bx)) < 0.07 || (p[1] / blockH - row) < 0.1;
  const carved = glyphs && face === 'front' && v > 0.3 && v < 0.7 && Math.sin(p[0] * 0.5) * Math.sin(p[1] * 0.6) > 0.55;
  return { mat: M.stone, alb: 0.5 + (hash2(Math.floor(bx), row) - 0.5) * 0.25 - (seam ? 0.25 : 0) - (carved ? 0.22 : 0) + (face === 'top' ? 0.12 : 0) };
};

/**
 * A leaf: a broad, curving blade from `root` along `dir`, arching up and then
 * down, `L` long and `W` wide at its widest, with a pale midrib.
 */
const leaf = (B: Builder, body: number, root: V3, dir: V3, L: number, W: number, sp: number, mat: number, droop: number, flags = 0, tattered = false) => {
  const d = norm(dir);
  const side = norm(cross(d, [0, -1, 0]));
  const sd: V3 = Math.hypot(...side) > 0.1 ? side : [0, 0, 1];
  for (let u = 0; u <= 1; u += sp / L) {
    const w = Math.sin(Math.PI * Math.min(1, u * 1.1)) * W;
    const c = add(add(root, scl(d, u * L)), [0, droop * L * u * u, 0]);
    for (let v = -1; v <= 1; v += sp / Math.max(w, sp)) {
      if (tattered && Math.abs(v) > 0.3 && Math.sin(u * 40) > 0.6) continue;
      const p = add(c, scl(sd, v * w));
      const rib = Math.abs(v) < 0.12;
      B.surfel(p, [0, -1, 0], sp * 0.95, mat, rib ? 0.72 : 0.5 + v * 0.1 - u * 0.08, body, flags | F.twoSided);
    }
  }
};

interface PlantOut { plants: Plant[]; flowers: V3[] }

/** Starts a burnable plant: its body (origin at its foot), and above it a body for its smoke. */
const plantBody = (B: Builder, kind: PlantKind, base: V3, h: number) => {
  const body = B.body({ kind: 'plant', name: kind, pos: base, scale: [1, 1, 1], params: [0, 0, 0, 0], extra: [0, h, 0, 0] });
  const smoke = B.body({ kind: 'smoke', name: 'smoke', pos: [0, 0, 0], attach: { parent: body, offset: [0, 0, 0] }, params: [0, 0, 0, 0] });
  return { body, smoke };
};

/**
 * Fire for a plant: tongues of flame over its front and top (their own body, hidden
 * until it burns and flickered then), sparks and a glow round it (gated by how hard
 * it burns), and smoke rising off it (gated by its smoke body).
 */
const fireFor = (B: Builder, ctx: Ctx, body: number, smoke: number, r: number, h: number, rand: () => number) => {
  const flame = B.body({ kind: 'flame', name: 'flame', pos: [0, 0, 0], attach: { parent: body, offset: [0, 0, 0] }, scale: [0, 0, 0] });
  const sp = Math.max(1.5, ctx.sp(0) * 0.6);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n - 0.5) * 2.2;
    // Spread over the plant's front and over its top, standing up.
    const at: V3 = [Math.sin(a) * r * 0.75, -h * (0.35 + Math.cos(a) * 0.55) , r * (0.45 + rand() * 0.3)];
    const tall = r * (0.35 + rand() * 0.3);
    ellipsoid(B, flame, [tall * 0.38, tall, tall * 0.3], sp, d => ({ mat: M.flame, alb: 0.15 + (1 - d[1]) * 0.25, flags: F.emissive }), [at[0], at[1] - tall * 0.6, at[2]]);
    ellipsoid(B, flame, [tall * 0.2, tall * 0.55, tall * 0.16], sp, () => ({ mat: M.flame, alb: 0.75, flags: F.emissive }), [at[0], at[1] - tall * 0.4, at[2] + tall * 0.3]);
  }
  for (let i = 0; i < 5; i++) {
    const p: V3 = [(rand() - 0.5) * r * 1.2, -h * (0.6 + rand() * 0.4), r * 0.6];
    B.glowAt(p, r * 0.12, [1, 0.6, 0.2], body, G.gate | G.rain, rand(), -h * 1.2);
  }
  B.glowAt([0, -h * 0.55, r * 0.9], r * 1.4, [0.55, 0.22, 0.05], body, G.gate | G.flicker, rand());
  return flame;
  for (let i = 0; i < 4; i++) {
    B.glowAt([(rand() - 0.5) * r * 0.6, -h * (0.8 + rand() * 0.3), 0], r * (0.55 + rand() * 0.3), [0.34, 0.32, 0.31], smoke, G.gate | G.paint | G.rain, rand(), -h * 2.4);
  }
};

const addPlant = (out: PlantOut, kind: PlantKind, body: number, smoke: number, flame: number, base: V3, r: number, h: number, flowers: boolean) => {
  out.plants.push({ kind, body, smoke, flame, base, mid: [base[0], base[1] - h * 0.5, base[2]], r, h, flowers });
  if (flowers) out.flowers.push([base[0], base[1] - h * 0.8, base[2]]);
};

/** A crown of the canopy: a few round masses of leaves, now and then speckled with flowers. */
const crown = (B: Builder, ctx: Ctx, out: PlantOut, base: V3, r: number, mat: number) => {
  const { rand } = ctx;
  const sp = ctx.sp(base[2]) * 1.6;
  const h = r * 1.7;
  const { body, smoke } = plantBody(B, 'crown', base, h);
  const flowers = rand() < 0.25;
  const fmat = rand() < 0.5 ? M.pink : M.yellow;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + rand();
    const c: V3 = [Math.cos(a) * r * 0.45, -h * 0.55 - (i === 0 ? r * 0.25 : 0), Math.sin(a) * r * 0.3];
    sphere(B, body, r * (0.6 + rand() * 0.15), sp, d => {
      if (d[2] < -0.35) return null;
      const n = fbm(d[0] * 3 + i, d[1] * 3, d[2] * 3, 7 + i, 2);
      const dot = flowers && hash2(d[0] * 9 + i, d[1] * 9) > 0.9;
      return { mat: dot ? fmat : mat, alb: 0.48 - d[1] * 0.22 + (n - 0.5) * 0.5, flags: F.char };
    }, c);
  }
  const flame = fireFor(B, ctx, body, smoke, r, h, rand);
  addPlant(out, 'crown', body, smoke, flame, base, r, h, flowers);
};

const fern = (B: Builder, ctx: Ctx, out: PlantOut, base: V3, r: number) => {
  const { rand } = ctx;
  const sp = ctx.sp(base[2]) * 0.8;
  const h = r * 0.9;
  const { body, smoke } = plantBody(B, 'fern', base, h);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rand() * 0.3;
    const dir: V3 = [Math.cos(a), -0.9, Math.sin(a) * 0.6];
    leaf(B, body, [0, -h * 0.05, 0], dir, r, r * 0.16, sp, M.frond, 1.1, F.char, true);
  }
  const flame = fireFor(B, ctx, body, smoke, r * 0.8, h, rand);
  addPlant(out, 'fern', body, smoke, flame, base, r, h, false);
};

const banana = (B: Builder, ctx: Ctx, out: PlantOut, base: V3, r: number) => {
  const { rand } = ctx;
  const sp = ctx.sp(base[2]) * 0.85;
  const stem = r * 0.9;
  const h = stem + r * 0.6;
  const { body, smoke } = plantBody(B, 'banana', base, h);
  tube(B, body, [[0, 0, 0], [r * 0.05, -stem, 0]], u => r * 0.09 * (1 - u * 0.3), sp, (u, n) => ({ mat: M.lime, alb: 0.45 + n[0] * 0.1 + u * 0.1 }), F.char);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rand() * 0.4;
    leaf(B, body, [r * 0.05, -stem, 0], [Math.cos(a), -0.7, Math.sin(a) * 0.55], r * (1 + rand() * 0.3), r * 0.28, sp, i % 2 ? M.lime : M.leaf, 1.4, F.char, rand() < 0.5);
  }
  const flame = fireFor(B, ctx, body, smoke, r, h, rand);
  addPlant(out, 'banana', body, smoke, flame, base, r, h, false);
};

const bromeliad = (B: Builder, ctx: Ctx, out: PlantOut, base: V3, r: number) => {
  const { rand } = ctx;
  const sp = ctx.sp(base[2]) * 0.7;
  const h = r * 1.2;
  const { body, smoke } = plantBody(B, 'bromeliad', base, h);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    leaf(B, body, [0, -r * 0.05, 0], [Math.cos(a), -1.2, Math.sin(a) * 0.6], r * 0.7, r * 0.12, sp, M.jade, 0.9, F.char);
  }
  // The flower spike: red bracts up a stalk.
  const spike = rand() < 0.5 ? M.red : M.pink;
  tube(B, body, [[0, -r * 0.1, 0], [0, -h, 0]], u => r * (0.14 - u * 0.06), sp, (u, n) => ({ mat: spike, alb: 0.55 + n[0] * 0.15 + (Math.sin(u * 30) > 0.3 ? 0.15 : 0) }), F.char);
  const flame = fireFor(B, ctx, body, smoke, r * 0.7, h, rand);
  addPlant(out, 'bromeliad', body, smoke, flame, base, r, h, true);
};

const bush = (B: Builder, ctx: Ctx, out: PlantOut, base: V3, r: number) => {
  const { rand } = ctx;
  const sp = ctx.sp(base[2]) * 0.8;
  const h = r * 1.2;
  const { body, smoke } = plantBody(B, 'bush', base, h);
  const fmat = [M.pink, M.yellow, M.red][Math.floor(rand() * 3)];
  for (let i = 0; i < 3; i++) {
    const c: V3 = [(i - 1) * r * 0.5, -h * 0.45 - (i === 1 ? r * 0.2 : 0), (rand() - 0.5) * r * 0.3];
    sphere(B, body, r * (0.45 + rand() * 0.12), sp, d => {
      if (d[2] < -0.35) return null;
      const bloom = hash2(d[0] * 8 + i, d[1] * 8 + d[2] * 3) > 0.74 && d[1] < 0.3;
      return { mat: bloom ? fmat : M.leaf, alb: bloom ? 0.7 - d[1] * 0.1 : 0.5 - d[1] * 0.2, flags: F.char };
    }, c);
  }
  const flame = fireFor(B, ctx, body, smoke, r, h, rand);
  addPlant(out, 'bush', body, smoke, flame, base, r, h, true);
};

/** A vine hanging from `root` (its body's origin), swaying, leaves along it, burnable. */
const vine = (B: Builder, ctx: Ctx, out: PlantOut, root: V3, L: number) => {
  const { rand } = ctx;
  const sp = ctx.sp(root[2]) * 0.75;
  const body = B.body({ kind: 'plant', name: 'vine', pos: root, scale: [1, 1, 1], params: [0.006, -L, 0, rand() * 6], extra: [0, L, 0, 0] });
  const smoke = B.body({ kind: 'smoke', name: 'smoke', pos: [0, 0, 0], attach: { parent: body, offset: [0, 0, 0] }, params: [0, 0, 0, 0] });
  // Hanging down: local +y is down, so the burn's "from the bottom up" is read with the vine's height upside down; it simply chars along its length.
  const path: V3[] = [];
  for (let y = 0; y <= L; y += sp) path.push([Math.sin(y * 0.03 + root[0]) * 4, y, 0]);
  tube(B, body, path, () => L * 0.012 + 1.2, sp, (_u, n) => ({ mat: M.vine, alb: 0.45 + n[0] * 0.15 }), F.char | F.wobble);
  for (let y = sp * 2; y < L; y += sp * 2.5) {
    const s = Math.floor(y / sp) % 2 ? 1 : -1;
    const at: V3 = [Math.sin(y * 0.03 + root[0]) * 4, y, 1];
    ellipsoid(B, body, [4 + L * 0.012, 2.5, 2], sp * 0.6, d => ({ mat: M.vine, alb: 0.6 - d[1] * 0.2, flags: F.char | F.wobble }), [at[0] + s * 4, at[1], at[2]]);
  }
  for (let i = 0; i < 3; i++) B.glowAt([0, L * (0.2 + i * 0.3), 6], 10 + L * 0.03, [0.6, 0.25, 0.06], body, G.gate | G.flicker, rand());
  B.glowAt([0, L * 0.3, 0], 18, [0.34, 0.32, 0.31], smoke, G.gate | G.paint | G.rain, rand(), -L);
  const flame = B.body({ kind: 'flame', name: 'flame', pos: [0, 0, 0], attach: { parent: body, offset: [0, 0, 0] }, scale: [0, 0, 0] });
  for (let y = L * 0.1; y < L; y += L * 0.22) {
    const tall = 7 + L * 0.02;
    ellipsoid(B, flame, [tall * 0.4, tall, tall * 0.3], sp, d => ({ mat: M.flame, alb: 0.2 + (1 - d[1]) * 0.25, flags: F.emissive }), [0, y - tall * 0.5, 4]);
  }
  // Its "base" for nearness and its foot: halfway down.
  out.plants.push({ kind: 'vine', body, smoke, flame, base: root, mid: [root[0], root[1] + L * 0.5, root[2]], r: 10, h: L, flowers: false });
};

const palm = (B: Builder, ctx: Ctx, out: PlantOut, base: V3, h: number) => {
  const { rand } = ctx;
  const sp = ctx.sp(base[2]) * 0.85;
  const { body, smoke } = plantBody(B, 'palm', base, h);
  const lean = (rand() - 0.5) * 0.4;
  const trunk: V3[] = [];
  for (let u = 0; u <= 1; u += 0.1) trunk.push([Math.sin(u * 1.5) * lean * h * 0.4, -u * h, 0]);
  tube(B, body, trunk, u => h * (0.045 - u * 0.012), sp, (u, n) => ({ mat: M.bark, alb: 0.45 + n[0] * 0.15 + (Math.sin(u * 60) > 0.5 ? 0.12 : 0) }), F.char);
  const top = trunk[trunk.length - 1];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rand() * 0.3;
    leaf(B, body, top, [Math.cos(a), -0.5, Math.sin(a) * 0.6], h * 0.42, h * 0.07, sp, M.frond, 1.6, F.char, true);
  }
  const flame = fireFor(B, ctx, body, smoke, h * 0.3, h, rand);
  out.plants.push({ kind: 'palm', body, smoke, flame, base, mid: [base[0] + top[0], base[1] - h * 0.85, base[2]], r: h * 0.3, h, flowers: false });
};

/** A stepped temple: tiers of mossy stone, a stair up the front, a shrine on top, and maybe a fire altar before it. */
const temple = (B: Builder, ctx: Ctx, out: PlantOut, base: V3, W: number, seed: number, altar: boolean, inward: number) => {
  const { rand } = ctx;
  const sp = ctx.sp(base[2]) * 1.55;
  const body = B.body({ kind: 'temple', pos: base });
  const tiers = 4;
  const tierH = W * 0.16;
  const look = stoneLook(seed, W * 0.12, tierH * 0.45, true);
  let y = 0;
  const perches: V3[] = [];
  for (let t = 0; t < tiers; t++) {
    const w = W * (1 - t * 0.2), d = W * (0.6 - t * 0.1);
    box(B, body, [0, -y - tierH / 2, 0], [w, tierH, d], sp, look);
    // Plants on the tier's ledge, and vines down its face.
    if (t > 0) {
      const ly = -y;
      for (const sx of [-1, 1]) {
        const p = add(base, [sx * (w / 2 + W * 0.05), ly, W * (0.33 - t * 0.05)]);
        const pick = rand();
        if (pick < 0.3) fern(B, ctx, out, p, W * 0.09);
        else if (pick < 0.55) bromeliad(B, ctx, out, p, W * 0.07);
        else if (pick < 0.75) bush(B, ctx, out, p, W * 0.08);
      }
    }
    for (let v = 0; v < 2; v++) {
      if (rand() < 0.4) continue;
      const vx = (rand() - 0.5) * w * 0.8;
      vine(B, ctx, out, add(base, [vx, -y - tierH, d / 2 + 2]), tierH * (1.2 + rand() * 1.8));
    }
    y += tierH;
  }
  // The stair up the middle of the front.
  const stairW = W * 0.18;
  for (let i = 0; i < 12; i++) {
    const sy = (i + 0.5) * (y / 12);
    // Each step stands just proud of the tier it climbs.
    const t = Math.min(tiers - 1, Math.floor(sy / tierH));
    const front = W * (0.6 - t * 0.1) / 2 + W * 0.04;
    box(B, body, [0, -sy, front], [stairW, y / 12, W * 0.08], sp, (f, u, v, p) => ({ ...look(f, u, v, p), mat: M.stone, alb: f === 'top' ? 0.66 : 0.38 }), []);
  }
  // The shrine on top, with a dark doorway.
  const sw = W * 0.3, sh = W * 0.22;
  box(B, body, [0, -y - sh / 2, 0], [sw, sh, W * 0.22], sp, (f, u, v, p) => (f === 'front' && Math.abs(u - 0.5) < 0.17 && v > 0.35 ? { mat: M.ink, alb: 0.3 } : look(f, u, v, p)));
  box(B, body, [0, -y - sh - W * 0.03, 0], [sw * 1.2, W * 0.06, W * 0.27], sp, look);
  perches.push(add(base, [-sw * 0.5, -y - sh - W * 0.06, 0]), add(base, [sw * 0.5, -y - sh - W * 0.06, 0]));
  const top = add(base, [0, -y, W * 0.2]);
  let alt: Altar | null = null;
  if (altar) {
    // A stone brazier on the top step before the shrine, its fire always going.
    const ab = B.body({ kind: 'altar', pos: top, params: [0, 0, 0.4, 0] });
    box(B, ab, [0, -W * 0.03, 0], [W * 0.12, W * 0.06, W * 0.08], sp * 0.8, (f, u, v, p) => ({ ...look(f, u, v, p), mat: M.stone }));
    ellipsoid(B, ab, [W * 0.05, W * 0.015, W * 0.03], sp * 0.6, () => ({ mat: M.ember, alb: 0.7, flags: F.emissive }), [0, -W * 0.065, 0]);
    for (let i = 0; i < 6; i++) B.glowAt([(rand() - 0.5) * W * 0.06, -W * 0.09, 0], W * 0.04, [1, 0.5, 0.12], ab, G.flicker | G.rain, rand(), -W * 0.12);
    B.glowAt([0, -W * 0.1, 0], W * 0.15, [0.6, 0.25, 0.06], ab, G.flicker | G.gate, rand());
    alt = { body: ab, top: add(top, [0, -W * 0.08, 0]) };
  }
  // A palm or two growing out of the ruin's shoulders.
  if (rand() < 0.7) palm(B, ctx, out, add(base, [inward * -W * 0.42, -tierH, -W * 0.1]), W * (0.8 + rand() * 0.4));
  void body;
  return { perches, altar: alt, top: y };
};

/** A giant carved stone face, half swallowed by the jungle: brow, hollow eyes, broad nose, a mouth, ear spools and a headdress. */
const stoneFace = (B: Builder, ctx: Ctx, out: PlantOut, base: V3, W: number, seed: number) => {
  const { rand } = ctx;
  const sp = ctx.sp(base[2]) * 1.45;
  const body = B.body({ kind: 'face', pos: base });
  const look = stoneLook(seed, W * 0.14, W * 0.1);
  const faceLook = (f: 'front' | 'top' | 'side', u: number, v: number, p: V3) => {
    const l = look(f, u, v, p);
    return l.mat === M.moss ? l : { mat: M.face, alb: l.alb };
  };
  const H = W * 1.1;
  box(B, body, [0, -H / 2, 0], [W, H, W * 0.6], sp, faceLook);
  // Headdress: a band of glyphs and a crest of stone plumes.
  box(B, body, [0, -H - W * 0.08, 0], [W * 1.15, W * 0.16, W * 0.66], sp, stoneLook(seed + 1, W * 0.1, W * 0.08, true));
  for (let i = -2; i <= 2; i++) box(B, body, [i * W * 0.22, -H - W * 0.25, 0], [W * 0.14, W * 0.2, W * 0.2], sp, look);
  const front = W * 0.3;
  // Brow and hollow eyes.
  box(B, body, [0, -H * 0.66, front + W * 0.03], [W * 0.8, W * 0.08, W * 0.06], sp, faceLook);
  for (const sx of [-1, 1]) {
    box(B, body, [sx * W * 0.22, -H * 0.56, front + 1], [W * 0.2, W * 0.1, 2], sp, () => ({ mat: M.ink, alb: 0.25 }), []);
    // Ear spools.
    sphere(B, body, W * 0.1, sp, d => (d[0] * sx < -0.2 ? null : { mat: M.face, alb: 0.55 + d[1] * -0.1 }), [sx * W * 0.53, -H * 0.5, front * 0.4]);
    sphere(B, body, W * 0.04, sp, () => ({ mat: M.jade, alb: 0.6 }), [sx * W * 0.6, -H * 0.5, front * 0.45]);
  }
  // Nose and mouth.
  box(B, body, [0, -H * 0.42, front + W * 0.06], [W * 0.18, W * 0.24, W * 0.12], sp, faceLook);
  box(B, body, [0, -H * 0.22, front + 1], [W * 0.42, W * 0.06, 2], sp, () => ({ mat: M.ink, alb: 0.25 }), []);
  box(B, body, [0, -H * 0.28, front + W * 0.02], [W * 0.5, W * 0.04, W * 0.04], sp, faceLook);
  // Vines over its head and down its cheeks.
  for (let i = 0; i < 4; i++) vine(B, ctx, out, add(base, [(rand() - 0.5) * W * 0.9, -H - W * 0.1, front + 3]), H * (0.3 + rand() * 0.5));
  // Plants sprouting from the headdress.
  fern(B, ctx, out, add(base, [-W * 0.35, -H - W * 0.16, W * 0.1]), W * 0.16);
  if (rand() < 0.7) bromeliad(B, ctx, out, add(base, [W * 0.35, -H - W * 0.16, W * 0.15]), W * 0.11);
  return { perches: [add(base, [W * 0.1, -H - W * 0.36, 0]), add(base, [-W * 0.3, -H - W * 0.36, 0])], top: H };
};

/** The low sun behind the jungle, in the haze. */
const sun = (B: Builder, ctx: Ctx) => {
  const z = -2.6 * ctx.f;
  const R = 54 * ctx.s * ctx.k(z);
  const pos = ctx.at(0.76, 140, z);
  const body = B.body({ kind: 'sun', pos, radius: R });
  sphere(B, body, R, ctx.sp(z) * 1.4, d => (d[2] < -0.1 ? null : { mat: M.sun, alb: 0.6 + d[2] * 0.25 - Math.max(0, d[1]) * 0.3, flags: F.emissive }));
  B.glowAt([0, 0, 0], R * 5, [0.45, 0.25, 0.1], body, 0, 0);
  B.glowAt([0, 0, 0], R * 2.4, [0.75, 0.45, 0.2], body, 0, 0.3);
};

/**
 * Far off in the haze, down the gutters: treelines of canopy, rising here and
 * there into the stepped silhouette of another temple, in two layers, the
 * further one paler; and a little mist lying over them.
 */
const farJungle = (B: Builder, ctx: Ctx) => {
  const { rand, f, viewH, pageH, s } = ctx;
  // Flat silhouettes, each layer one tone (the nearer darker), so they read as forest far off rather than as cloud.
  for (const [zf, mat, spacing, reach, tone] of [[2.2, M.farhaze, 2.4, 0.11, 0.5], [1.1, M.haze, 1.9, 0.14, 0.22]] as const) {
    const z = -zf * f;
    const k = ctx.k(z);
    const body = B.body({ kind: 'far', pos: [0, 0, 0] });
    const sp = ctx.sp(z) * spacing;
    const top = viewH / 2 - (viewH / 2) * k, bottom = pageH - viewH / 2 + (viewH / 2) * k;
    for (const side of [-1, 1]) {
      for (let y = top; y < bottom; y += (90 + rand() * 60) * k) {
        // A lump of treeline, its inner edge no further in than `reach`.
        const r = (22 + rand() * 16) * k * s;
        const sx = side < 0 ? reach - 0.035 - rand() * 0.05 : 1 - reach + 0.035 + rand() * 0.05;
        const p = ctx.at(sx, y, z);
        sphere(B, body, r, sp, d => (d[2] < 0.2 ? null : { mat, alb: tone + (d[1] < -0.6 ? 0.08 : 0), flags: F.emissive }), p);
        sphere(B, body, r * 1.3, sp, d => (d[2] < 0.2 ? null : { mat, alb: tone, flags: F.emissive }), [p[0] + side * r * 1.2, p[1] + r * 0.3, p[2] - r * 0.3]);
        if (rand() < 0.12) {
          const W = (50 + rand() * 30) * k * s;
          for (let t = 0; t < 4; t++) box(B, body, [p[0] + side * W * 0.3, p[1] - r * 0.5 - (t + 0.5) * W * 0.16, p[2] - W * 0.2], [W * (1 - t * 0.2), W * 0.16, W * 0.3], sp, () => ({ mat, alb: tone + 0.06, flags: F.emissive }), []);
        }
        if (rand() < 0.3) B.glowAt([p[0], p[1] + r * 0.6, p[2] + r], r * 1.6, [0.06, 0.08, 0.07], body, G.flicker, rand());
      }
    }
  }
};

/** Embers and seed fluff drifting up through the warm air. */
const motes = (B: Builder, ctx: Ctx) => {
  const { rand, f, pageH, viewH } = ctx;
  const body = B.body({ kind: 'motes', pos: [0, 0, 0] });
  const count = Math.round((pageH / viewH) * 18);
  for (let i = 0; i < count; i++) {
    const z = -(rand() * 0.6) * f;
    const k = ctx.k(z);
    const sx = rand() < 0.5 ? rand() * 0.2 : 0.8 + rand() * 0.2;
    const p = ctx.at(sx, rand() * pageH, z);
    B.glowAt(p, (2.4 + rand() * 1.4) * k, rand() < 0.5 ? [1, 0.55, 0.18] : [0.6, 0.7, 0.5], body, G.flicker | G.rain, rand(), -260 * k);
  }
};

// -------------------------------------------------------------------- scene ---

export const buildScene = (viewW: number, viewH: number, pageH: number, seed = 37): RuinsScene => {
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
  farJungle(B, ctx);

  const out: PlantOut = { plants: [], flowers: [] };
  const perches: V3[] = [];
  const altars: Altar[] = [];
  const discs: Disc[] = [];
  const clear = (d: Disc, margin: number) => discs.every(o => screenClearance(d, o, f, viewW, viewH) > margin);
  const heroClear = (d: Disc) => {
    const kz = k(d.pos[2]);
    const sx = (d.pos[0] - viewW / 2) / kz + viewW / 2;
    const sy = d.pos[1] / kz + (viewH / 2) * (1 - 1 / kz);
    const r = d.r / kz;
    return !(sy - r < viewH * 0.95 && sx + r > viewW * 0.04 && sx - r < viewW * (phone ? 1 : 0.7));
  };

  // The ruins down the gutters, on alternate sides, each rising out of a mound of canopy.
  const first = viewH * 0.62;
  const step = phone ? 560 : 600;
  const count = Math.max(3, Math.floor((pageH - first) / step) + 1);
  for (let i = 0; i < count; i++) {
    const right = i % 2 === 0;
    for (let tries = 0; tries < 14; tries++) {
      const z = -(0.12 + rand() * 0.38) * f;
      const kz = k(z);
      const W = (phone ? 95 : 150 + rand() * 40) * s * kz;
      const sx = right ? 0.9 - rand() * 0.04 : 0.1 + rand() * 0.04;
      const base = at(sx, first + i * step + (rand() - 0.5) * 160 + tries * 30, z);
      const d: Disc = { pos: [base[0], base[1] - W * 0.35, z], r: W * 0.95 };
      if ((!clear(d, 16) || !heroClear(d)) && tries < 13) continue;
      discs.push(d);
      const inward = right ? -1 : 1;
      const kind = i % 3 === 1 ? 'face' : 'temple';
      if (kind === 'temple') {
        const t = temple(B, ctx, out, base, W, seed + i * 11, i % 2 === 0 || i % 5 === 0, inward);
        perches.push(...t.perches);
        if (t.altar) altars.push(t.altar);
      } else {
        const fc = stoneFace(B, ctx, out, add(base, [0, 0, -W * 0.1]), W * 0.75, seed + i * 11);
        perches.push(...fc.perches);
      }
      // The canopy it rises out of: crowns round its foot, the nearest ones in front and lower.
      const crowns = 7 + Math.floor(rand() * 3);
      for (let c = 0; c < crowns; c++) {
        const u = c / (crowns - 1) - 0.5;
        const front = c % 2 === 0;
        const p = add(base, [u * W * 1.5 + (rand() - 0.5) * W * 0.12, W * (front ? 0.22 : 0.1) + Math.abs(u) * W * 0.12, front ? W * 0.45 : -W * 0.15]);
        crown(B, ctx, out, p, W * (0.2 + rand() * 0.08), [M.leaf, M.lime, M.moss, M.jade][Math.floor(rand() * 4)]);
        if (c % 3 === 1) perches.push([p[0], p[1] - W * 0.55, p[2]]);
      }
      // A banana plant or two at the jungle's edge, and some ferns.
      banana(B, ctx, out, add(base, [inward * W * 0.65, W * 0.05, W * 0.35]), W * 0.2);
      if (rand() < 0.6) fern(B, ctx, out, add(base, [-inward * W * 0.55, W * 0.12, W * 0.45]), W * 0.14);
      if (rand() < 0.6) bush(B, ctx, out, add(base, [inward * W * 0.2, W * 0.2, W * 0.55]), W * 0.12);
      // Mist pooling under the canopy.
      const mist = B.body({ kind: 'mist', pos: add(base, [0, W * 0.5, 0]) });
      for (let m = 0; m < 6; m++) B.glowAt([(rand() - 0.5) * W * 1.8, rand() * W * 0.3, W * 0.2], W * 0.35, [0.1, 0.13, 0.12], mist, G.flicker, rand());
      break;
    }
  }

  motes(B, ctx);
  const life = populateLife(B, { ...ctx, plants: out.plants, flowers: out.flowers, perches, altars });
  return {
    ...B.pack(),
    focal: f,
    viewW, viewH, pageH,
    plants: out.plants, altars, perches,
    life,
    events: { nextBurn: 90 + rand() * 40 },
  };
};

// ------------------------------------------------------------------- light ---

/** Runs the world for a frame: the phoenix, the fires and the birds, and the twilight (warmed by whatever burns). */
export const stepWorld = (scene: RuinsScene, fr: SurfelFrame): WorldLight => {
  if (fr.dt > 0) {
    scene.events.nextBurn -= fr.dt;
    if (scene.events.nextBurn <= 0) { scene.life.wantBurn = true; scene.events.nextBurn = 120 + Math.random() * 60; }
  }
  stepLife(scene, fr.dt, fr as Cam, fr.pointer);
  const depth = Math.max(0, Math.min(1, fr.scrollY / Math.max(1, scene.pageH - fr.viewH)));
  const top = mixHex('#12283a', '#0e2030', depth);
  const bottom = mixHex('#e2b672', '#a09a70', depth);
  const blaze = Math.max(scene.life.blaze, Math.min(1, scene.life.burning * 0.12));
  return {
    sun: 1 + blaze * 0.2,
    glow: 1 + scene.life.blaze * 0.6,
    flash: scene.life.flash,
    gloom: 0,
    tint: [0.06 * blaze, 0.02 * blaze, 0],
    top,
    bottom,
  };
};
