/**
 * Folded paper: one square sheet of 32 triangular facets that can fold into a
 * crane, a frog or a boat and open out again.
 *
 * Every model is mapped onto the same sheet, facet for facet (`MAPS`), so any
 * of them can unfold to the flat square and fold up into another. Facets a
 * model doesn't show are tucked away inside it. A fold plays in three steps:
 * the sheet folds in half corner to corner, then in half again (real hinged
 * folds: those facets swing over about the crease), then the folded stack
 * opens out into the model, part by part (each facet turning rigidly from
 * where it lay in the stack to where it sits in the model). Unfolding plays it
 * backwards.
 *
 * Model coordinates: X forward, Y up, Z to the right, in units of half the
 * sheet's side.
 */

import { V3, cross, norm } from '../space/space';

export type Form = 'sheet' | 'crane' | 'frog' | 'boat';
export type Model = Exclude<Form, 'sheet'>;
export const FACETS = 32;

// -------------------------------------------------------------- the sheet ---

/** The flat sheet's facets, in units (the square runs -1..1 in X and Z), each wound to face up. */
export const SHEET: V3[][] = (() => {
  const tris: V3[][] = [];
  const g = 4, h = 2 / g;
  for (let j = 0; j < g; j++) {
    for (let i = 0; i < g; i++) {
      const x0 = -1 + i * h, z0 = -1 + j * h, x1 = x0 + h, z1 = z0 + h;
      const a: V3 = [x0, 0, z0], b: V3 = [x1, 0, z0], c: V3 = [x1, 0, z1], d: V3 = [x0, 0, z1];
      // The squares on the main diagonal's quarters split along it, the others along the other one, so both diagonals are creases.
      if ((i < 2) === (j < 2)) tris.push([a, c, b], [a, d, c]);
      else tris.push([a, d, b], [b, d, c]);
    }
  }
  // Facing up (+Y): cross(b - a, c - a).y > 0.
  return tris.map(t => (cross(sub(t[1], t[0]), sub(t[2], t[0]))[1] < 0 ? [t[0], t[2], t[1]] : t));
})();

function sub(a: V3, b: V3): V3 { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
const centroid = (t: V3[]): V3 => [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3, (t[0][2] + t[1][2] + t[2][2]) / 3];

// --------------------------------------------------------------- the models ---

/** A model facet: its corners and which part of the model it is (parts open out in order). */
interface MFacet { v: V3[]; part: number }

/** Mirror a point to the other side (Z). */
const mz = (p: V3, s: number): V3 => [p[0], p[1], p[2] * s];

/**
 * The crane. `flap` is the wings' stroke (-1 down to 1 up), `bend` how far the
 * outer wing lags; `rest` folds the wings half up, as one floating on the water.
 */
const crane = (flap: number, bend: number): MFacet[] => {
  const T0: V3 = [-0.32, 0.3, 0], N0: V3 = [0.32, 0.3, 0];
  const keel: V3 = [0, -0.16, 0];
  const L: V3 = [0, 0.1, -0.17], R: V3 = [0, 0.1, 0.17];
  const out: MFacet[] = [
    { v: [T0, N0, L], part: 0 }, { v: [T0, R, N0], part: 0 },
    { v: [T0, keel, L], part: 0 }, { v: [N0, L, keel], part: 0 },
    { v: [T0, R, keel], part: 0 }, { v: [N0, keel, R], part: 0 },
  ];
  // The neck rises forward to the head, which bends down into a beak; the tail rises behind.
  const H: V3 = [0.78, 0.92, 0], K: V3 = [1.02, 0.74, 0];
  const Tt: V3 = [-0.92, 0.9, 0];
  for (const s of [-1, 1]) {
    out.push({ v: [N0, mz([0.18, 0.16, 0.035], s), H], part: 1 });
    out.push({ v: [H, mz([0.74, 0.78, 0.03], s), K], part: 2 });
    out.push({ v: [T0, mz([-0.2, 0.16, 0.035], s), Tt], part: 1 });
  }
  // The wings, from the ridge of the back, creased along the middle.
  const th1 = 0.22 + flap * 0.62;
  const th2 = th1 - 0.18 + bend;
  const ridge = 0.3;
  const wingAt = (x: number, d: number, th: number, s: number): V3 => [x, ridge + d * Math.sin(th), s * d * Math.cos(th)];
  for (const s of [-1, 1]) {
    const r0: V3 = [-0.26, ridge, 0], r1: V3 = [0.24, ridge, 0];
    const lead = wingAt(0.16, 0.52, th1, s), trail = wingAt(-0.38, 0.52, th1, s);
    const elbow: V3 = [-0.02, ridge + 0.52 * Math.sin(th1), s * 0.52 * Math.cos(th1)];
    const tip: V3 = [elbow[0] + 0.06, elbow[1] + 0.56 * Math.sin(th2), elbow[2] + s * 0.56 * Math.cos(th2)];
    out.push({ v: [r0, r1, lead], part: 3 });
    out.push({ v: [r0, lead, trail], part: 3 });
    out.push({ v: [trail, lead, tip], part: 4 });
  }
  return out;
};

/** The frog, crouched (`jump` 0) or stretched out mid-leap (`jump` 1). */
const frog = (jump: number): MFacet[] => {
  const F: V3 = [0.58, 0.16, 0], Ap: V3 = [-0.04, 0.46 + jump * 0.04, 0];
  const out: MFacet[] = [];
  for (const s of [-1, 1]) {
    const FL = mz([0.26, 0.08, 0.34], s), BL = mz([-0.42, 0.18, 0.38], s);
    out.push({ v: [F, FL, Ap], part: 0 });
    out.push({ v: [FL, BL, Ap], part: 0 });
    // An eye: a little pyramid on the head.
    const e0 = mz([0.42, 0.2, 0.12], s), e1 = mz([0.24, 0.3, 0.1], s), e2 = mz([0.3, 0.18, 0.26], s), eA = mz([0.36, 0.44, 0.18], s);
    out.push({ v: [e0, e1, eA], part: 2 });
    out.push({ v: [e1, e2, eA], part: 2 });
    // A front leg reaching forward.
    out.push({ v: [FL, mz([0.62, -0.02, 0.56], s), mz([0.16, 0.02, 0.44], s)], part: 1 });
    // The back leg: folded up under the hip, or kicked out behind in a leap.
    const knee = mz([-0.08 - jump * 0.5, 0.26 - jump * 0.12, 0.62 - jump * 0.18], s);
    const foot = mz([-0.66 - jump * 0.42, 0.0, 0.58 - jump * 0.2], s);
    const hip = mz([-0.22, 0.08, 0.36], s);
    out.push({ v: [BL, knee, hip], part: 1 });
    out.push({ v: [BL, foot, knee], part: 3 });
  }
  out.push({ v: [mz([-0.42, 0.18, 0.38], -1), mz([-0.42, 0.18, 0.38], 1), Ap], part: 0 });
  return out;
};

/** The boat: a hull of two creased sides meeting at bow and stern, and the tent of a sail between. */
const boat = (): MFacet[] => {
  const bow: V3 = [0.9, 0.36, 0], stern: V3 = [-0.9, 0.36, 0];
  const kb: V3 = [0.46, -0.06, 0], ks: V3 = [-0.46, -0.06, 0];
  const out: MFacet[] = [];
  for (const s of [-1, 1]) {
    const top = mz([0, 0.32, 0.3], s);
    out.push({ v: [bow, top, kb], part: 0 });
    out.push({ v: [top, ks, kb], part: 0 });
    out.push({ v: [top, stern, ks], part: 0 });
    // The sail's side, and a flap folded down inside the hull.
    const sf = mz([0.44, 0.3, 0.05], s), sb = mz([-0.44, 0.3, 0.05], s);
    out.push({ v: [sb, sf, [0, 1.2, 0]], part: 2 });
    out.push({ v: [bow, mz([0.34, 0.26, 0.16], s), top], part: 1 });
    out.push({ v: [stern, top, mz([-0.34, 0.26, 0.16], s)], part: 1 });
  }
  return out;
};

const MAKERS: Record<Model, (p: number, q: number) => MFacet[]> = {
  crane: (p, q) => crane(p, q),
  frog: p => frog(p),
  boat: () => boat(),
};
/** Where each model's middle is (its facets face away from it), and where hidden facets tuck away. */
const CORE: Record<Model, V3> = { crane: [0, 0.12, 0], frog: [0.02, 0.22, 0], boat: [0, 0.5, 0] };
/** Model units to sheet units: how big each model comes out of the same square. */
export const MODEL_SCALE: Record<Model, number> = { crane: 0.78, frog: 0.84, boat: 0.8 };
/** How high the model's lowest point is above its origin, in model units: what it floats on. */
export const KEEL: Record<Model, number> = { crane: 0.16, frog: 0.02, boat: 0.06 };

/** Which of a model's facets are wound the wrong way round to face out from its core, decided once in its rest pose. */
const FLIPS: Partial<Record<Model, boolean[]>> = {};
/** A model's facets in a pose, each wound to face outward (as in its rest pose, so a flapping wing never turns inside out). */
const facetsOf = (model: Model, a: number, b: number) => {
  const fs = MAKERS[model](a, b);
  const flips = FLIPS[model] ?? (FLIPS[model] = MAKERS[model](0.2, 0).map(f => {
    const n = cross(sub(f.v[1], f.v[0]), sub(f.v[2], f.v[0]));
    const c = sub(centroid(f.v), CORE[model]);
    return n[0] * c[0] + n[1] * c[1] + n[2] * c[2] < 0;
  }));
  for (let i = 0; i < fs.length; i++) if (flips[i]) fs[i].v = [fs[i].v[0], fs[i].v[2], fs[i].v[1]];
  return fs;
};

/** For each sheet facet: which model facet it becomes (-1: tucked away), with which corner first. */
interface FacetMap { src: Int16Array; shift: Int8Array; order: Float32Array; parts: number }

/**
 * Pairs the sheet's facets with a model's, each model facet taking the free
 * sheet facet nearest where it lies seen from above, the biggest first, so
 * facets move as little as they can.
 */
const mapModel = (model: Model): FacetMap => {
  const fs = facetsOf(model, 0.2, 0);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const f of fs) for (const p of f.v) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[2]); maxZ = Math.max(maxZ, p[2]); }
  const sx = 1.6 / Math.max(maxX - minX, 1e-3), sz = 1.6 / Math.max(maxZ - minZ, 1e-3);
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  const area = (f: MFacet) => { const n = cross(sub(f.v[1], f.v[0]), sub(f.v[2], f.v[0])); return Math.hypot(n[0], n[1], n[2]); };
  const order = fs.map((_, i) => i).sort((a, b) => area(fs[b]) - area(fs[a]));
  const src = new Int16Array(FACETS).fill(-1);
  const shift = new Int8Array(FACETS);
  const free = new Set(SHEET.map((_, i) => i));
  const sheetC = SHEET.map(centroid);
  for (const fi of order) {
    const c = centroid(fs[fi].v);
    const px = (c[0] - cx) * sx, pz = (c[2] - cz) * sz;
    let best = -1, bd = Infinity;
    for (const si of free) { const d = (sheetC[si][0] - px) ** 2 + (sheetC[si][2] - pz) ** 2; if (d < bd) { bd = d; best = si; } }
    free.delete(best);
    src[best] = fi;
    // The corner order whose directions from the middle best match the sheet facet's, seen from above.
    const mc = c, sc = sheetC[best];
    let bs = 0, score = -Infinity;
    for (let k = 0; k < 3; k++) {
      let sum = 0;
      for (let v = 0; v < 3; v++) {
        const m = fs[fi].v[(v + k) % 3], q = SHEET[best][v];
        const a = norm([(m[0] - mc[0]) * sx, 0, (m[2] - mc[2]) * sz]), b = norm([q[0] - sc[0], 0, q[2] - sc[2]]);
        sum += a[0] * b[0] + a[2] * b[2];
      }
      if (sum > score) { score = sum; bs = k; }
    }
    shift[best] = bs;
  }
  const parts = Math.max(...fs.map(f => f.part)) + 1;
  // When each facet opens out (0 first, 1 last): tucked facets first, then part by part, with a little stagger.
  const ord = new Float32Array(FACETS);
  for (let i = 0; i < FACETS; i++) ord[i] = src[i] < 0 ? 0 : (fs[src[i]].part + 1) / (parts + 1) + ((i * 37) % 11) / 11 * 0.08;
  return { src, shift, order: ord, parts };
};

const MAPS: Record<Model, FacetMap> = { crane: mapModel('crane'), frog: mapModel('frog'), boat: mapModel('boat') };

// --------------------------------------------------------------- the folds ---

/** Rotate `p` about the unit axis `k` through the origin by `a` (Rodrigues). */
const turn = (p: V3, k: V3, a: number): V3 => {
  const c = Math.cos(a), s = Math.sin(a);
  const d = k[0] * p[0] + k[1] * p[1] + k[2] * p[2];
  const x = cross(k, p);
  return [p[0] * c + x[0] * s + k[0] * d * (1 - c), p[1] * c + x[1] * s + k[1] * d * (1 - c), p[2] * c + x[2] * s + k[2] * d * (1 - c)];
};
const D1: V3 = norm([1, 0, 1]), D2: V3 = norm([1, 0, -1]);
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

/** The fold's three steps, as shares of the whole: in half, in half again, then opening into the model. */
const STEP1 = 0.28, STEP2 = 0.52;

/**
 * Sheet facet `i`'s corners partway through the two hinged folds (`u` = share
 * of the whole fold, up to STEP2), in sheet units, with layers lifted apart a
 * hair (`lift`, in sheet units) so they don't fight.
 */
const hinged = (i: number, u: number, lift: number, out: V3[]) => {
  const a = ease(u / STEP1), b = ease((u - STEP1) / (STEP2 - STEP1));
  const t = SHEET[i];
  const c = centroid(t);
  // First fold: the half on one side of the main diagonal swings up and over onto the other.
  const first = c[0] - c[2] > 0;
  // Second fold: after the first, the half on one side of the other diagonal swings over.
  const cAfter = first ? [c[2], 0, c[0]] : c;
  const second = cAfter[0] + cAfter[2] > 0;
  for (let v = 0; v < 3; v++) {
    let p: V3 = [t[v][0], t[v][1], t[v][2]];
    if (first && a > 0) { p = turn(p, D1, a * Math.PI); p[1] += lift * a; }
    if (second && b > 0) { p = turn(p, D2, -b * Math.PI); p[1] += lift * 2.5 * b; }
    out[v] = p;
  }
};

// Quaternion helpers for turning a facet rigidly from one place to another.
type Q = [number, number, number, number];
const frameOf = (a: V3, b: V3, c: V3): number[] => {
  const x = norm(sub(b, a));
  const n = norm(cross(sub(b, a), sub(c, a)));
  const y = cross(n, x);
  // Columns x, y, n (row-major).
  return [x[0], y[0], n[0], x[1], y[1], n[1], x[2], y[2], n[2]];
};
const toQ = (m: number[]): Q => {
  const tr = m[0] + m[4] + m[8];
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; return [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, s / 4]; }
  if (m[0] > m[4] && m[0] > m[8]) { const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; return [s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; }
  if (m[4] > m[8]) { const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; return [(m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; }
  const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; return [(m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4, (m[3] - m[1]) / s];
};
const slerp = (a: Q, b: Q, t: number): Q => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const bb: Q = d < 0 ? [-b[0], -b[1], -b[2], -b[3]] : b;
  d = Math.abs(d);
  let k0 = 1 - t, k1 = t;
  if (d < 0.9995) { const w = Math.acos(d), s = Math.sin(w); k0 = Math.sin((1 - t) * w) / s; k1 = Math.sin(t * w) / s; }
  const q: Q = [a[0] * k0 + bb[0] * k1, a[1] * k0 + bb[1] * k1, a[2] * k0 + bb[2] * k1, a[3] * k0 + bb[3] * k1];
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
};
const fromQ = (q: Q): number[] => {
  const [x, y, z, w] = q;
  return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
};
const tmul = (m: number[], v: V3): V3 => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
const mulv = (m: number[], v: V3): V3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];

/** Facet `i` turned rigidly from corners `p` to corners `q` by `t`, lifted `lift` at the middle of its swing. */
const swing = (p: V3[], q: V3[], t: number, lift: number, out: V3[]) => {
  if (t <= 0) { out[0] = p[0]; out[1] = p[1]; out[2] = p[2]; return; }
  if (t >= 1) { out[0] = q[0]; out[1] = q[1]; out[2] = q[2]; return; }
  const cp = centroid(p), cq = centroid(q);
  const Rp = frameOf(p[0], p[1], p[2]), Rq = frameOf(q[0], q[1], q[2]);
  const R = fromQ(slerp(toQ(Rp), toQ(Rq), t));
  const c: V3 = [cp[0] + (cq[0] - cp[0]) * t, cp[1] + (cq[1] - cp[1]) * t + Math.sin(t * Math.PI) * lift, cp[2] + (cq[2] - cp[2]) * t];
  for (let v = 0; v < 3; v++) {
    const lp = tmul(Rp, sub(p[v], cp)), lq = tmul(Rq, sub(q[v], cq));
    const l: V3 = [lp[0] + (lq[0] - lp[0]) * t, lp[1] + (lq[1] - lp[1]) * t, lp[2] + (lq[2] - lp[2]) * t];
    const w = mulv(R, l);
    out[v] = [c[0] + w[0], c[1] + w[1], c[2] + w[2]];
  }
};

/** What a model's pose asks of it this frame: wing stroke and lag, or the frog's leap. */
export interface Shape { a: number; b: number }

/**
 * Every sheet facet's corners for a paper folded `fold` of the way (0 flat, 1
 * fully) into `model` in pose `shape`, in sheet units, in the paper's own frame
 * (X forward, Y up), written to `out` (FACETS x 3 corners). Tucked facets in a
 * finished model are written as null.
 */
export const facetCorners = (model: Model, fold: number, shape: Shape, out: (V3[] | null)[]) => {
  const map = MAPS[model];
  const k = MODEL_SCALE[model];
  const fs = fold > STEP2 ? facetsOf(model, shape.a, shape.b) : null;
  const core = CORE[model];
  const tmp: V3[] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const goal: V3[] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  // The model floats with its keel at the sheet's level, and sits in the middle of the square.
  const rise = KEEL[model] * k;
  for (let i = 0; i < FACETS; i++) {
    const o = out[i] ?? (out[i] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
    hinged(i, Math.min(fold, STEP2), 0.012, tmp);
    if (!fs) { o[0] = tmp[0]; o[1] = tmp[1]; o[2] = tmp[2]; continue; }
    const t = ease(clamp01(((fold - STEP2) / (1 - STEP2)) * 1.5 - map.order[i] * 0.5));
    const src = map.src[i];
    if (src < 0) {
      // Tucked away: shrinks into the model's middle.
      if (t >= 1) { out[i] = null; continue; }
      for (let v = 0; v < 3; v++) {
        const p = tmp[v], c: V3 = [core[0] * k, core[1] * k + rise, core[2] * k];
        const sh = 1 - t;
        goal[v] = [c[0] + (p[0] - c[0]) * sh * 0.05, c[1] + (p[1] - c[1]) * sh * 0.05, c[2] + (p[2] - c[2]) * sh * 0.05];
      }
      swing(tmp, goal, t, 0, o);
      continue;
    }
    const mf = fs[src].v, sh = map.shift[i];
    for (let v = 0; v < 3; v++) { const p = mf[(v + sh) % 3]; goal[v] = [p[0] * k, p[1] * k + rise, p[2] * k]; }
    swing(tmp, goal, t, 0.25, o);
  }
};

/** The longest any of sheet facet `i`'s edges gets, in sheet units, in the sheet or any model: what its surfels must cover. */
export const facetReach = (i: number) => {
  let m = 0;
  const edge = (t: V3[]) => Math.max(Math.hypot(...sub(t[0], t[1])), Math.hypot(...sub(t[1], t[2])), Math.hypot(...sub(t[2], t[0])));
  m = edge(SHEET[i]);
  for (const model of ['crane', 'frog', 'boat'] as Model[]) {
    const src = MAPS[model].src[i];
    if (src < 0) continue;
    for (const [a, b] of [[1, 0], [-0.6, 0.3], [0.2, 0]] as [number, number][]) {
      const fs = MAKERS[model](a, b);
      m = Math.max(m, edge(fs[src].v) * MODEL_SCALE[model]);
    }
  }
  return m;
};

/** How far each model's facet stagger runs, for debugging the map. */
export const mapOf = (model: Model) => MAPS[model];
