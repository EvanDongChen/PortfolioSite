/**
 * The origami world's paper creatures. Each is one square sheet (32 facets, one
 * body each; see origamiPaper.ts) that is a crane, a frog or a boat, or a flat
 * sheet on its way between them:
 * - sheets are blown in from beyond the screen's edge, fluttering down onto the
 *   water like leaves, lie there a moment and fold themselves up;
 * - cranes take off flapping, fly about the gutters with their shadows sliding
 *   over the water, shy away from the cursor, land on open water and float
 *   with their wings half raised, then fly on or unfold;
 * - frogs sit on lily pads and leap from pad to pad, legs kicked out behind,
 *   the pad dipping under them as they land; the cursor sends them hopping off;
 * - boats sail slowly about, rocking, steering round islands and pads.
 * Anything resting can unfold back into its sheet and refold into something
 * else. A breeze now and then sweeps across the screen (`stepBreeze`), heeling
 * boats, tipping pads and lifting a few resting things that tumble downwind
 * and refold where they land. `direct` stages one of these in view every 3-6 s, mostly a fresh sheet
 * dropping in; a click does it at once (`poke`).
 */

import { V3 } from '../space/space';
import { BACK, Builder, F, Island, M, OrigamiCamera, OrigamiScene, Pad, SH, fillTri, hideBody, mul3, setBody, toScreen, toWorld } from './origami';
import { FACETS, Model, Shape, facetCorners, facetReach } from './origamiPaper';

type Mode = 'park' | 'fall' | 'float' | 'fold' | 'unfold' | 'rest' | 'takeoff' | 'fly' | 'land' | 'sit' | 'hop' | 'sail' | 'tumble';

export interface Paper {
  /** Its first facet body; the other 31 follow. */
  first: number;
  /** The sheet's side, CSS px. */
  S: number;
  model: Model;
  /** What it folds into next, once unfolded. */
  next: Model;
  /** 0 a flat sheet, 1 fully folded. */
  fold: number;
  mode: Mode;
  /** Time in this mode, and how long the mode lasts where that's fixed. */
  t: number;
  dur: number;
  /** Scene position (X across, Y up off the water, Z down the page), velocity, heading and lean. */
  p: V3;
  v: V3;
  yaw: number;
  pitch: number;
  roll: number;
  /** Wingbeat phase and strength. */
  phase: number;
  flap: number;
  /** A frog's leap: 0 crouched, 1 stretched out. */
  jump: number;
  /** The pad it sits on or is leaping for (-1 none). */
  pad: number;
  from: V3;
  to: V3;
  hopH: number;
  /** Where a crane is flying to. */
  goal: V3;
  /** How long until it does something else of its own accord. */
  wait: number;
  seed: number;
  /** How hard the breeze has it now (0 still), and which way it blows (+1 to the right). */
  gust: number;
  gustDir: number;
  /** Lifted by the breeze: it unfolds fast and is carried off tumbling, to refold where it lands. */
  blown: boolean;
}

/** A gust sweeping across the screen: its front's x, which way it goes, and how far through it is. */
export interface Breeze {
  /** Seconds since it started (-1: none blowing). */
  t: number;
  dur: number;
  dir: number;
  front: number;
  /** Seconds until the next one. */
  next: number;
}

export interface OrigamiLife {
  papers: Paper[];
  /** Shadows on the water: world x, y and the ellipse's radii, as the renderer reads them. */
  shadows: Float32Array;
  shadowN: number;
  /** Ripple rings: world x, y, radius, strength. */
  rings: Float32Array;
  ringN: number;
  /** Rings still spreading. */
  ripples: { x: number; y: number; r: number; max: number; speed: number }[];
  /** Seconds until the next fold staged in view. */
  nextShow: number;
  shows: number;
  last: { x: number; y: number } | null;
  time: number;
  breeze: Breeze;
  /** How many more things the breeze blowing now may lift. */
  liftQuota: number;
}

const MAX_SHADOWS = 32;
const MAX_RINGS = 32;
const SP = 3.3;
// Papers' colours (functions: origami.ts and this module import each other, so nothing of its may be used at load).
const COLOURS = () => [M.vermilion, M.pink, M.gold, M.teal, M.sky, M.indigo, M.violet, M.orange, M.cream];
const FROG_COLOURS = () => [M.lime, M.leaf, M.teal, M.lime];
const BOAT_COLOURS = () => [M.cream, M.gold, M.sky, M.vermilion, M.cream];

interface PopOpts {
  rand: () => number;
  viewW: number; viewH: number; pageH: number; phone: boolean; s: number;
  islands: Island[]; pads: Pad[]; gutter: number;
}

/** Sizes of sheet each makes, CSS px: what comes out a nicely sized crane, frog or boat. */
const SIZE: Record<Model, number> = { crane: 86, frog: 76, boat: 84 };

/** Builds a paper's 32 facet bodies: each a triangle in its own frame, which the pose stretches onto its corners. */
const buildPaper = (B: Builder, S: number, colour: number, model: Model, rand: () => number): Paper => {
  const first = B.bodies;
  for (let i = 0; i < FACETS; i++) {
    const body = B.body();
    // Long enough to cover the facet at its biggest, as drawn (the shear stretches some ways a little).
    const reach = facetReach(i) * (S / 2) * 1.15;
    fillTri(B, body, [0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], reach, colour + BACK * M.cream, 0.5, F.twoSided, SP);
  }
  return {
    first, S, model, next: model, fold: 1, mode: 'park', t: 0, dur: 0,
    p: [0, 0, 0], v: [0, 0, 0], yaw: rand() * Math.PI * 2, pitch: 0, roll: 0,
    phase: rand() * 6, flap: 0, jump: 0, pad: -1, from: [0, 0, 0], to: [0, 0, 0], hopH: 0,
    goal: [0, 0, 0], wait: 5 + rand() * 10, seed: rand() * 100, gust: 0, gustDir: 1, blown: false,
  };
};

export const populateLife = (B: Builder, o: PopOpts): OrigamiLife => {
  const { rand, viewW, viewH, pageH, phone, s, pads, gutter } = o;
  const papers: Paper[] = [];
  const k = phone ? 0.8 : s;
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  const gutterX = () => (rand() < 0.5 ? gutter * (0.25 + rand() * 0.6) : viewW - gutter * (0.25 + rand() * 0.6));

  // Cranes, flying from the start, a few in the opening view.
  const cranes = Math.max(3, Math.round(pageH / 650));
  for (let i = 0; i < cranes; i++) {
    const c = buildPaper(B, SIZE.crane * k, pick(COLOURS()), 'crane', rand);
    const z = i < 2 ? viewH * (0.3 + rand() * 0.5) : rand() * pageH;
    c.p = [phone ? rand() * viewW : i < 2 ? viewW - gutter * (0.3 + rand() * 0.5) : gutterX(), 90 + rand() * 70, z];
    c.mode = 'fly';
    c.flap = 0.5;
    c.wait = 20 + rand() * 30;
    c.goal = [c.p[0], c.p[1], c.p[2] + (rand() - 0.5) * 300];
    papers.push(c);
  }
  // Frogs on pads.
  const freePads = pads.map((_, i) => i).sort(() => rand() - 0.5);
  const frogs = Math.min(freePads.length, Math.max(2, Math.round(pageH / 700)));
  for (let i = 0; i < frogs; i++) {
    const pi = freePads[i];
    const f = buildPaper(B, SIZE.frog * k, pick(FROG_COLOURS()), 'frog', rand);
    f.pad = pi;
    pads[pi].taken = true;
    f.p = [pads[pi].x, pads[pi].r * 0.07, pads[pi].z];
    f.mode = 'sit';
    f.wait = 2 + rand() * 6;
    papers.push(f);
  }
  // Boats, sailing.
  const boats = Math.max(2, Math.round(pageH / 900));
  for (let i = 0; i < boats; i++) {
    const b = buildPaper(B, SIZE.boat * k, pick(BOAT_COLOURS()), 'boat', rand);
    b.p = [phone ? rand() * viewW : gutterX(), 0.5, i === 0 ? viewH * 0.85 : viewH + rand() * (pageH - viewH)];
    b.mode = 'sail';
    b.wait = 40 + rand() * 40;
    papers.push(b);
  }
  // Spare sheets, waiting off stage for the director to drop them in.
  for (let i = 0; i < 6; i++) {
    const p = buildPaper(B, SIZE.crane * k, pick(COLOURS()), 'crane', rand);
    p.mode = 'park';
    papers.push(p);
  }
  return {
    papers,
    shadows: new Float32Array(MAX_SHADOWS * 4), shadowN: 0,
    rings: new Float32Array(MAX_RINGS * 4), ringN: 0,
    ripples: [],
    // The first fold comes soon after arriving, so the page shows what it does.
    nextShow: 1.2,
    shows: 0,
    last: null,
    time: 0,
    // The first gust comes a little while after arriving, then every minute or so.
    breeze: { t: -1, dur: 3.6, dir: 1, front: 0, next: 25 },
    liftQuota: 0,
  };
};

// ------------------------------------------------------------------ helpers ---

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const turnTo = (a: number, to: number, max: number) => a + Math.max(-max, Math.min(max, wrapA(to - a)));

/** Is scene point (x, z) open water: off the islands and the pads? */
const openWater = (sc: OrigamiScene, x: number, z: number, pad = 14) =>
  x > 20 && x < sc.viewW - 20 && sc.islands.every(i => Math.hypot(i.x - x, (i.z - z) / 0.85) > i.r + pad) && sc.pads.every(p => Math.hypot(p.x - x, p.z - z) > p.r + pad);

export const addRing = (life: OrigamiLife, x: number, z: number, max = 34, speed = 30) => {
  if (life.ripples.length > 40) life.ripples.shift();
  life.ripples.push({ x, y: z, r: 2, max, speed });
};

const inView = (cam: OrigamiCamera, z: number, margin = 160) => z > cam.scrollY - margin && z < cam.scrollY + cam.viewH + margin;

/** Where on screen a paper is now. */
const screenOf = (sc: OrigamiScene, cam: OrigamiCamera, p: Paper) => toScreen(sc, cam, toWorld(p.p));

// ------------------------------------------------------------------- posing ---

const corners: (V3[] | null)[] = [];
const shapeOf = (p: Paper, time: number): Shape => {
  if (p.model === 'crane') {
    if (p.mode === 'fly' || p.mode === 'takeoff' || p.mode === 'land') {
      const f = p.flap;
      return { a: Math.sin(p.phase) * 0.95 * f + 0.12 * (1 - f), b: Math.cos(p.phase) * 0.35 * f + 0.06 * (1 - f) };
    }
    // Floating: wings half raised, stirring now and then.
    return { a: 0.55 + Math.sin(time * 1.3 + p.seed) * 0.05, b: -0.05 };
  }
  if (p.model === 'frog') return { a: p.jump, b: 0 };
  return { a: 0, b: 0 };
};

/** Writes a paper's 32 facet bodies from where it is and how it's folded. */
const posePaper = (sc: OrigamiScene, p: Paper, time: number) => {
  const pose = sc.pose;
  if (p.mode === 'park') { for (let i = 0; i < FACETS; i++) hideBody(pose, p.first + i); return; }
  facetCorners(p.model, p.fold, shapeOf(p, time), corners);
  const h = p.S / 2;
  const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
  const cp = Math.cos(p.pitch), spch = Math.sin(p.pitch);
  const roll = p.roll + gustRoll(p, time);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const place = (v: V3): V3 => {
    // Roll about X, pitch about Z, then heading about Y; X forward, Z to the right.
    let x = v[0] * h, y = v[1] * h, z = v[2] * h;
    const y1 = y * cr - z * sr, z1 = y * sr + z * cr; y = y1; z = z1;
    const x2 = x * cp - y * spch, y2 = x * spch + y * cp; x = x2; y = y2;
    // Forward is (cos, 0, sin) and right is (-sin, 0, cos).
    return toWorld([p.p[0] + x * cy - z * sy, p.p[1] + y, p.p[2] + x * sy + z * cy]);
  };
  for (let i = 0; i < FACETS; i++) {
    const c = corners[i];
    if (!c) { hideBody(pose, p.first + i); continue; }
    const A = place(c[0]), Bv = place(c[1]), C = place(c[2]);
    const e1: V3 = [Bv[0] - A[0], Bv[1] - A[1], Bv[2] - A[2]];
    const e2: V3 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const n: V3 = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-6) { hideBody(pose, p.first + i); continue; }
    // The shear into world space flips handedness, so the face's outward side is against the edges' cross product.
    n[0] /= -l; n[1] /= -l; n[2] /= -l;
    setBody(pose, p.first + i, [e1[0], e2[0], n[0], e1[1], e2[1], n[1], e1[2], e2[2], n[2]], A);
  }
};

// --------------------------------------------------------------- behaviour ---

const startFold = (p: Paper) => { p.mode = 'fold'; p.t = 0; };
/** Unfold, to fold up again as `next`. */
export const startUnfold = (p: Paper, next: Model) => {
  p.next = next;
  p.mode = 'unfold';
  p.t = 0;
  p.p[1] = 0.5;
  p.pitch = 0; p.roll = 0;
  p.flap = 0; p.jump = 0;
};

const freePad = (sc: OrigamiScene, p: Paper) => {
  if (p.pad >= 0) { sc.pads[p.pad].taken = false; p.pad = -1; }
};

/** A pad for a frog to leap to: free, within reach, away from `away` if given; nearer ones likelier. */
const padFor = (sc: OrigamiScene, p: Paper, reach: number, away: [number, number] | null) => {
  let best = -1, bs = -Infinity;
  sc.pads.forEach((q, i) => {
    if (q.taken || i === p.pad) return;
    const d = Math.hypot(q.x - p.p[0], q.z - p.p[2]);
    if (d > reach || d < 20) return;
    let score = -d / reach + Math.random() * 0.8;
    if (away) score += (Math.hypot(q.x - away[0], q.z - away[1]) - Math.hypot(p.p[0] - away[0], p.p[2] - away[1])) / 100;
    if (score > bs) { bs = score; best = i; }
  });
  return best;
};

const nearestPad = (sc: OrigamiScene, p: Paper) => {
  let best = -1, bd = Infinity;
  sc.pads.forEach((q, i) => { if (q.taken) return; const d = Math.hypot(q.x - p.p[0], q.z - p.p[2]); if (d < bd) { bd = d; best = i; } });
  return best;
};

/** Leap towards `to` (on pad `pad`, or the water if -1). */
const hop = (p: Paper, to: V3, pad: number) => {
  p.mode = 'hop';
  p.t = 0;
  p.from = [p.p[0], p.p[1], p.p[2]];
  p.to = to;
  const d = Math.hypot(to[0] - p.p[0], to[2] - p.p[2]);
  p.dur = 0.55 + d / 520;
  p.hopH = 26 + d * 0.28;
  p.pad = pad;
  p.yaw = Math.atan2(to[2] - p.p[2], to[0] - p.p[0]);
};

/** A frog with nowhere to sit leaps for the nearest pad, in bounds of up to 170 px over open water. */
const frogSeeksPad = (sc: OrigamiScene, p: Paper) => {
  const pi = nearestPad(sc, p);
  if (pi < 0) { p.mode = 'sit'; p.wait = 3; return; }
  const q = sc.pads[pi];
  const d = Math.hypot(q.x - p.p[0], q.z - p.p[2]);
  if (d < 170) { q.taken = true; hop(p, [q.x, q.r * 0.07, q.z], pi); return; }
  const u = 150 / d;
  hop(p, [p.p[0] + (q.x - p.p[0]) * u, 0.3, p.p[2] + (q.z - p.p[2]) * u], -1);
};

const pickCraneGoal = (sc: OrigamiScene, p: Paper, cam: OrigamiCamera) => {
  const gutter = Math.max(60, (sc.viewW - 900) / 2);
  const side = Math.random() < 0.5 ? 0 : 1;
  const x = sc.viewW < 640 ? Math.random() * sc.viewW : side ? sc.viewW - gutter * (0.15 + Math.random() * 0.8) : gutter * (0.15 + Math.random() * 0.8);
  // Mostly within a screen or so of where it is; drawn back towards the view when it strays far.
  const centre = inView(cam, p.p[2], cam.viewH) ? p.p[2] : cam.scrollY + cam.viewH / 2;
  const z = Math.max(80, Math.min(sc.pageH - 60, centre + (Math.random() - 0.5) * cam.viewH * 1.2));
  // Not over the hero's words: there, keep to the right-hand side.
  const heroX = sc.viewW < 640 ? x : z < sc.viewH * 0.95 && x < sc.viewW * 0.68 ? sc.viewW - gutter * (0.2 + Math.random() * 0.6) : x;
  p.goal = [heroX, 80 + Math.random() * 90, z];
};

const stepPaper = (sc: OrigamiScene, life: OrigamiLife, p: Paper, dt: number, cam: OrigamiCamera, pointer: { x: number; y: number } | null) => {
  p.t += dt;
  const time = life.time;
  // The cursor, where it is near this paper on screen.
  let near: { dx: number; dy: number; d: number } | null = null;
  if (pointer && p.mode !== 'park') {
    const [sx, sy] = screenOf(sc, cam, p);
    const dx = sx - pointer.x, dy = sy - pointer.y, d = Math.hypot(dx, dy);
    if (d < 110) near = { dx, dy, d };
  }
  switch (p.mode) {
    case 'park':
      return;
    case 'fall': {
      // Blown in from beyond the screen's edge: carried across on the breeze, sinking as it goes,
      // rocking, sliding and turning like a leaf, until it settles where it's going.
      const u = Math.min(1, p.t / p.dur);
      const calm = 1 - u;
      p.p[0] = p.from[0] + (p.to[0] - p.from[0]) * u + Math.sin(p.t * 1.5 + p.seed) * 16 * calm;
      p.p[2] = p.from[2] + (p.to[2] - p.from[2]) * u + Math.cos(p.t * 1.1 + p.seed) * 10 * calm;
      p.p[1] = 0.5 + (p.from[1] - 0.5) * calm ** 1.4 + Math.sin(p.t * 2.3 + p.seed) * 7 * calm;
      p.pitch = Math.sin(p.t * 2.2 + p.seed) * 0.45 * calm;
      p.roll = Math.cos(p.t * 1.7 + p.seed) * 0.4 * calm + Math.sign(p.to[0] - p.from[0]) * 0.25 * calm;
      p.yaw += dt * 1.1 * calm;
      if (u >= 1) {
        p.p[1] = 0.5;
        p.mode = 'float';
        p.t = 0;
        p.dur = 1.4;
        addRing(life, p.p[0], p.p[2], p.S * 0.7, 36);
      }
      return;
    }
    case 'float': {
      p.pitch *= 1 - Math.min(1, dt * 5);
      p.roll *= 1 - Math.min(1, dt * 5);
      p.p[1] = 0.5 + Math.sin(time * 1.6 + p.seed) * 0.5;
      p.yaw += Math.sin(time * 0.4 + p.seed) * dt * 0.15;
      if (p.t > p.dur) { p.model = p.next; startFold(p); }
      return;
    }
    case 'fold': {
      p.fold = Math.min(1, p.fold + dt / 4.6);
      p.p[1] = 0.5 + Math.sin(time * 1.6 + p.seed) * 0.4;
      if (p.fold >= 1) {
        p.t = 0;
        if (p.model === 'crane') { p.mode = 'rest'; p.wait = 1.4; }
        else if (p.model === 'boat') { p.mode = 'sail'; p.wait = 45 + Math.random() * 40; }
        else frogSeeksPad(sc, p);
      }
      return;
    }
    case 'unfold': {
      p.fold = Math.max(0, p.fold - dt / (p.blown ? 1.1 : 3.6));
      if (p.fold <= 0) {
        if (p.blown) liftSheet(sc, p);
        else { p.mode = 'float'; p.t = 0; p.dur = 1.3; }
      }
      return;
    }
    case 'rest': {
      // Floating on the water, bobbing, turning slowly with the current.
      p.p[1] = 0.5 + Math.sin(time * 1.6 + p.seed) * 0.6;
      p.roll = Math.sin(time * 1.2 + p.seed) * 0.05;
      p.yaw += Math.sin(time * 0.3 + p.seed) * dt * 0.2;
      p.wait -= dt;
      if (near || p.wait <= 0) {
        if (!near && Math.random() < 0.4 && p.t > 3) startUnfold(p, Math.random() < 0.5 ? 'boat' : 'frog');
        else { p.mode = 'takeoff'; p.t = 0; if (near) p.yaw = Math.atan2(near.dy, near.dx); }
      }
      return;
    }
    case 'takeoff':
    case 'fly':
    case 'land': {
      const flying = p.mode !== 'land';
      if (p.mode === 'takeoff') {
        p.flap = Math.min(1, p.flap + dt * 3);
        if (p.t > 1.6) { p.mode = 'fly'; p.wait = 20 + Math.random() * 30; pickCraneGoal(sc, p, cam); }
      }
      const speed = p.mode === 'takeoff' ? 20 + p.t * 30 : p.mode === 'land' ? 34 : 58;
      const gx = p.goal[0] - p.p[0], gz = p.goal[2] - p.p[2];
      let want = Math.atan2(gz, gx);
      if (near && flying) {
        // Veer away from the cursor and beat harder.
        want = Math.atan2(near.dy, near.dx);
        p.flap = 1;
      }
      const before = p.yaw;
      p.yaw = turnTo(p.yaw, want, dt * (near ? 2.6 : 1.1));
      const turnRate = wrapA(p.yaw - before) / Math.max(dt, 1e-3);
      p.roll += (Math.max(-0.6, Math.min(0.6, turnRate * 0.5)) - p.roll) * Math.min(1, dt * 3);
      p.p[0] += Math.cos(p.yaw) * speed * dt;
      p.p[2] += Math.sin(p.yaw) * speed * dt;
      const wantY = p.mode === 'takeoff' ? 120 : p.mode === 'land' ? 0 : p.goal[1];
      const vy = Math.max(-30, Math.min(40, (wantY - p.p[1]) * 1.2));
      p.p[1] += vy * dt;
      p.pitch += (vy / 140 - p.pitch) * Math.min(1, dt * 2);
      // Beat when climbing or turning hard, glide otherwise.
      const beat = vy > 6 || Math.abs(turnRate) > 0.8 || p.mode === 'takeoff' || !!near || Math.sin(time * 0.35 + p.seed) > 0.55;
      p.flap += ((beat ? 1 : 0) - p.flap) * Math.min(1, dt * 1.6);
      p.phase += dt * (5.5 + p.flap * 3.5);
      p.p[0] = Math.max(-80, Math.min(sc.viewW + 80, p.p[0]));
      p.p[2] = Math.max(40, Math.min(sc.pageH - 40, p.p[2]));
      if (p.mode === 'fly') {
        if (Math.hypot(gx, gz) < 50) pickCraneGoal(sc, p, cam);
        p.wait -= dt;
        if (p.wait <= 0 && inView(cam, p.p[2], 0)) {
          // Come down on open water a little ahead.
          for (let i = 0; i < 12; i++) {
            const x = p.p[0] + Math.cos(p.yaw) * 120 + (Math.random() - 0.5) * 120, z = p.p[2] + Math.sin(p.yaw) * 120 + (Math.random() - 0.5) * 120;
            if (openWater(sc, x, z, 30)) { p.goal = [x, 0, z]; p.mode = 'land'; p.t = 0; break; }
          }
          if (p.mode === 'fly') p.wait = 4;
        }
      } else if (p.mode === 'land') {
        if (p.p[1] < 1.5) {
          p.p[1] = 0.5;
          p.mode = 'rest';
          p.t = 0;
          p.flap = 0;
          p.pitch = 0;
          p.wait = 8 + Math.random() * 10;
          addRing(life, p.p[0], p.p[2], p.S * 0.6, 32);
        }
      }
      return;
    }
    case 'tumble': {
      // Carried off downwind, flipping over and over, up and then down onto the water.
      const u = Math.min(1, p.t / p.dur);
      const settle = u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1;
      p.p[0] = p.from[0] + (p.to[0] - p.from[0]) * u;
      p.p[2] = p.from[2] + (p.to[2] - p.from[2]) * u;
      p.p[1] = 0.5 + 4 * p.hopH * u * (1 - u);
      p.pitch = Math.sin(p.t * 5.2 + p.seed) * 1.4 * settle;
      p.roll = (p.t * 6.5 * p.gustDir + p.seed) * settle;
      p.yaw += dt * 2.2 * settle;
      if (u >= 1) {
        p.p[1] = 0.5; p.pitch = 0; p.roll = 0;
        p.blown = false;
        p.mode = 'float';
        p.t = 0;
        p.dur = 1.2;
        addRing(life, p.p[0], p.p[2], p.S * 0.7, 40);
      }
      return;
    }
    case 'sit': {
      const q = p.pad >= 0 ? sc.pads[p.pad] : null;
      if (q) { p.p[0] = q.x; p.p[2] = q.z; p.p[1] = q.r * 0.07 - q.dip * 2 + Math.sin(time * 0.9 + q.seed) * 0.5; }
      p.jump += (0 - p.jump) * Math.min(1, dt * 6);
      p.wait -= dt;
      if (!q && p.wait <= 0) { frogSeeksPad(sc, p); return; }
      if (near || p.wait <= 0) {
        const away: [number, number] | null = near ? [p.p[0] - near.dx, p.p[2] - near.dy] : null;
        const pi = padFor(sc, p, near ? 300 : 240, away);
        if (pi >= 0) {
          freePad(sc, p);
          sc.pads[pi].taken = true;
          hop(p, [sc.pads[pi].x, sc.pads[pi].r * 0.07, sc.pads[pi].z], pi);
        } else if (!near && Math.random() < 0.3) {
          freePad(sc, p);
          startUnfold(p, 'crane');
        } else p.wait = 2 + Math.random() * 3;
        if (p.mode === 'sit') p.wait = 3 + Math.random() * 6;
      }
      return;
    }
    case 'hop': {
      const u = Math.min(1, p.t / p.dur);
      p.p[0] = p.from[0] + (p.to[0] - p.from[0]) * u;
      p.p[2] = p.from[2] + (p.to[2] - p.from[2]) * u;
      p.p[1] = p.from[1] + (p.to[1] - p.from[1]) * u + 4 * p.hopH * u * (1 - u);
      // Legs kick out on the way up, tuck back in for landing.
      p.jump = u < 0.12 ? -0.25 * (u / 0.12) : u < 0.7 ? Math.min(1, (u - 0.12) / 0.15) : Math.max(0, 1 - (u - 0.7) / 0.25);
      p.pitch = (0.5 - u) * 0.7;
      if (u >= 1) {
        p.pitch = 0;
        addRing(life, p.p[0], p.p[2], p.pad >= 0 ? sc.pads[p.pad].r * 1.6 : 30, 34);
        if (p.pad >= 0) { sc.pads[p.pad].dip = 1; p.mode = 'sit'; p.t = 0; p.wait = 3 + Math.random() * 7; }
        else frogSeeksPad(sc, p);
      }
      return;
    }
    case 'sail': {
      // Drifting slowly, rocking, with a gentle wander in its heading.
      let want = p.yaw + Math.sin(time * 0.13 + p.seed) * 0.6;
      const ahead: [number, number] = [p.p[0] + Math.cos(p.yaw) * 60, p.p[2] + Math.sin(p.yaw) * 60];
      for (const isl of sc.islands) {
        const d = Math.hypot(isl.x - ahead[0], isl.z - ahead[1]);
        if (d < isl.r + 50) want = Math.atan2(ahead[1] - isl.z, ahead[0] - isl.x);
      }
      for (const q of sc.pads) {
        if (Math.abs(q.z - ahead[1]) > 60) continue;
        if (Math.hypot(q.x - ahead[0], q.z - ahead[1]) < q.r + 24) want = Math.atan2(ahead[1] - q.z, ahead[0] - q.x);
      }
      if (ahead[0] < 30 || ahead[0] > sc.viewW - 30 || ahead[1] < sc.viewH * 0.3 || ahead[1] > sc.pageH - 60) {
        want = Math.atan2(Math.max(sc.viewH * 0.3, Math.min(sc.pageH - 60, ahead[1])) - p.p[2] + (ahead[1] < sc.viewH * 0.3 ? 80 : ahead[1] > sc.pageH - 60 ? -80 : 0), sc.viewW / 2 - p.p[0]);
      }
      let speed = 13;
      if (near) { want = Math.atan2(near.dy, near.dx); speed = 34; }
      p.yaw = turnTo(p.yaw, want, dt * (near ? 1.4 : 0.5));
      p.v[0] += (Math.cos(p.yaw) * speed - p.v[0]) * Math.min(1, dt * 0.8);
      p.v[2] += (Math.sin(p.yaw) * speed - p.v[2]) * Math.min(1, dt * 0.8);
      p.p[0] += p.v[0] * dt;
      p.p[2] += p.v[2] * dt;
      p.p[1] = 0.5 + Math.sin(time * 1.4 + p.seed) * 0.7;
      p.roll = Math.sin(time * 1.3 + p.seed) * 0.09;
      p.pitch = Math.sin(time * 0.9 + p.seed) * 0.04;
      p.wait -= dt;
      if (p.wait <= 0) {
        p.wait = 30 + Math.random() * 40;
        if (inView(cam, p.p[2], 0) && openWater(sc, p.p[0], p.p[2], 20)) { p.v = [0, 0, 0]; startUnfold(p, 'crane'); }
      }
      return;
    }
  }
};

/** Something resting in view, ready to unfold. */
const idleInView = (p: Paper, cam: OrigamiCamera) =>
  inView(cam, p.p[2], -60) && (p.mode === 'rest' || (p.mode === 'sail') || (p.mode === 'sit' && p.pad >= 0));

/** A different model than this one, for refolding: cranes most often. */
const another = (m: Model): Model => {
  const opts: Model[] = m === 'crane' ? ['boat', 'frog'] : m === 'boat' ? ['crane', 'crane', 'frog'] : ['crane', 'crane', 'boat'];
  return opts[Math.floor(Math.random() * opts.length)];
};

/**
 * Drops a sheet of paper in at screen point (sx, sy) to flutter down and fold into
 * `model`. The sheet comes from the spares, or from a paper well out of view.
 */
export const dropSheet = (sc: OrigamiScene, cam: OrigamiCamera, model: Model, at?: [number, number]) => {
  // `at` is a window point.
  const life = sc.life;
  const off = (p: Paper) => p.mode === 'park' || (!inView(cam, p.p[2], cam.viewH * 0.8) && p.mode !== 'fold' && p.mode !== 'unfold');
  const p = life.papers.find(q => q.mode === 'park') ?? life.papers.find(off);
  if (!p) return null;
  freePad(sc, p);
  const gutter = Math.max(60, (sc.viewW - 900) / 2);
  let x = 0, z = 0;
  for (let i = 0; i < 20; i++) {
    x = at ? at[0] : sc.viewW < 640 ? sc.viewW * (0.2 + Math.random() * 0.6) : Math.random() < 0.5 ? gutter * (0.35 + Math.random() * 0.4) : sc.viewW - gutter * (0.35 + Math.random() * 0.4);
    z = cam.scrollY + (at ? at[1] : cam.viewH * (0.3 + Math.random() * 0.45));
    if (openWater(sc, x, z, 30)) break;
    // A spot asked for that turns out to be on land: look round it for water.
    if (at) at = [at[0] + (Math.random() - 0.5) * 160, at[1] + (Math.random() - 0.5) * 160];
  }
  p.model = model;
  p.next = model;
  p.fold = 0;
  p.mode = 'fall';
  p.t = 0;
  // It starts beyond the nearer side of the screen, up off the water, a little above where it lands,
  // and is carried in; slow enough to watch, never long.
  const fromLeft = x < sc.viewW / 2;
  const startX = fromLeft ? -p.S * 1.2 : sc.viewW + p.S * 1.2;
  const startY = 150 + Math.random() * 60;
  p.from = [startX, startY, z - 60 - Math.random() * 80];
  p.to = [x, 0.5, z];
  p.dur = Math.max(3.5, Math.min(8, Math.hypot(x - startX, p.from[2] - z) / 55));
  p.p = [p.from[0], p.from[1], p.from[2]];
  p.v = [0, 0, 0];
  p.pitch = 0; p.roll = 0; p.flap = 0; p.jump = 0;
  p.yaw = Math.random() * Math.PI * 2;
  return p;
};

/** Unfolds whatever's nearest screen point (sx, sy), within `reach`, to refold as something else. */
export const poke = (sc: OrigamiScene, cam: OrigamiCamera, sx: number, sy: number, reach = 60) => {
  let best: Paper | null = null, bd = reach;
  for (const p of sc.life.papers) {
    if (p.mode === 'park' || p.mode === 'fold' || p.mode === 'unfold' || p.mode === 'fall' || p.mode === 'hop' || p.mode === 'tumble') continue;
    const [x, y] = screenOf(sc, cam, p);
    const d = Math.hypot(x - sx, y - sy);
    if (d < bd) { bd = d; best = p; }
  }
  if (!best) return false;
  if (best.mode === 'float') { best.t = best.dur; return true; }
  freePad(sc, best);
  best.v = [0, 0, 0];
  startUnfold(best, another(best.model));
  return true;
};

/** Every few seconds, stage a fold in view: usually a sheet drops in, sometimes something resting there unfolds and refolds. */
const direct = (sc: OrigamiScene, dt: number, cam: OrigamiCamera) => {
  const life = sc.life;
  life.nextShow -= dt;
  if (life.nextShow > 0) return;
  const busy = life.papers.filter(p => (p.mode === 'fold' || p.mode === 'unfold' || p.mode === 'fall') && inView(cam, p.p[2], 0)).length;
  if (busy >= 4) { life.nextShow = 1.5; return; }
  life.nextShow = 3 + Math.random() * 3;
  const first = life.shows++ === 0;
  const idle = life.papers.filter(p => idleInView(p, cam));
  if (!first && idle.length && Math.random() < 0.25) {
    const p = idle[Math.floor(Math.random() * idle.length)];
    freePad(sc, p);
    p.v = [0, 0, 0];
    startUnfold(p, another(p.model));
    return;
  }
  // The first is the page's signature: a sheet that comes down beside the hero and folds into a crane.
  const r = Math.random();
  dropSheet(sc, cam, first || r < 0.55 ? 'crane' : r < 0.8 ? 'boat' : 'frog', first && sc.viewW >= 640 ? [sc.viewW - Math.max(60, (sc.viewW - 900) / 2) * 0.55, cam.viewH * 0.62] : undefined);
};

// ------------------------------------------------------------------- breeze ---

/** A sheet the breeze has unfolded, lifted and carried off downwind onto open water, to refold there as something else. */
const liftSheet = (sc: OrigamiScene, p: Paper) => {
  p.mode = 'tumble';
  p.t = 0;
  p.from = [p.p[0], 0.5, p.p[2]];
  let to: V3 = [p.p[0], 0.5, p.p[2]];
  for (let i = 0; i < 16; i++) {
    const x = Math.max(60, Math.min(sc.viewW - 60, p.p[0] + p.gustDir * (260 + Math.random() * 260) * (i < 10 ? 1 : 0.5)));
    const z = p.p[2] + (Math.random() - 0.5) * 160;
    to = [x, 0.5, z];
    if (openWater(sc, x, z, 30)) break;
  }
  p.to = to;
  const d = Math.hypot(to[0] - p.p[0], to[2] - p.p[2]);
  p.dur = 2.4 + d / 220;
  p.hopH = 60 + d * 0.15;
};

/** Starts a gust across the screen, from the left or the right. */
export const startBreeze = (life: OrigamiLife, viewW: number) => {
  const b = life.breeze;
  b.dir = Math.random() < 0.5 ? 1 : -1;
  b.t = 0;
  b.dur = 3.6;
  b.front = b.dir > 0 ? -200 : viewW + 200;
  b.next = 55 + Math.random() * 35;
  // A few things resting in view it'll pick up as it reaches them.
  life.liftQuota = 2 + Math.floor(Math.random() * 2);
};

/** Moves the gust's front across the screen; whatever it passes heels over, gets pushed, or (a few) is lifted. */
const stepBreeze = (sc: OrigamiScene, dt: number, cam: OrigamiCamera) => {
  const life = sc.life;
  const b = life.breeze;
  if (b.t < 0) {
    b.next -= dt;
    if (b.next <= 0) startBreeze(life, sc.viewW);
    return;
  }
  b.t += dt;
  const from = b.front;
  b.front = (b.dir > 0 ? -200 : sc.viewW + 200) + b.dir * (sc.viewW + 400) * Math.min(1, b.t / b.dur);
  const lo = Math.min(from, b.front), hi = Math.max(from, b.front);
  for (const p of life.papers) {
    if (p.mode === 'park' || !inView(cam, p.p[2], 100)) continue;
    if (p.p[0] < lo || p.p[0] >= hi) continue;
    p.gust = 1;
    p.gustDir = b.dir;
    const restful = p.mode === 'rest' || p.mode === 'sail' || p.mode === 'float';
    if (restful && life.liftQuota > 0 && Math.random() < 0.6) {
      life.liftQuota--;
      p.v = [0, 0, 0];
      if (p.fold <= 0) liftSheet(sc, p);
      else startUnfold(p, another(p.model));
      p.blown = true;
    }
  }
  for (const q of sc.pads) {
    if (q.x >= lo && q.x < hi && inView(cam, q.z, 80)) { q.dip = Math.max(q.dip, 0.7); q.tilt = b.dir; }
  }
  if (b.t >= b.dur + 0.5) b.t = -1;
};

/** The breeze's hold on a paper: boats are pushed along and swing downwind, cranes carried sideways, floaters drift. */
const windOn = (p: Paper, dt: number) => {
  if (p.gust <= 0.001) { p.gust = 0; return; }
  p.gust *= Math.exp(-dt * 0.9);
  const g = p.gust;
  if (p.mode === 'sail') { p.p[0] += p.gustDir * 34 * g * dt; p.yaw = turnTo(p.yaw, p.gustDir > 0 ? 0 : Math.PI, dt * 0.6 * g); }
  if (p.mode === 'fly' || p.mode === 'takeoff' || p.mode === 'land') p.p[0] += p.gustDir * 60 * g * dt;
  if (p.mode === 'rest' || p.mode === 'float') p.p[0] += p.gustDir * 14 * g * dt;
};

/** How far the breeze tips a paper over now, added to its roll as it's posed: boats heel hard, the rest rock. */
const gustRoll = (p: Paper, time: number) => (p.gust > 0 && p.mode !== 'tumble' ? p.gustDir * p.gust * (p.mode === 'sail' ? 0.42 : 0.22) * (0.65 + 0.35 * Math.sin(time * 6 + p.seed)) : 0);

// -------------------------------------------------------------------- frame ---

/** Steps every paper, the pads and the ripples by `dt` seconds, and poses whatever's near the view. */
export const stepLife = (sc: OrigamiScene, dt: number, cam: OrigamiCamera, pointer: { x: number; y: number } | null) => {
  const life = sc.life;
  life.time += dt;
  if (dt > 0) {
    direct(sc, dt, cam);
    stepBreeze(sc, dt, cam);
    for (const p of life.papers) { stepPaper(sc, life, p, dt, cam, pointer); windOn(p, dt); }
    // The cursor stirs the water as it moves over it.
    if (pointer) {
      const wx = pointer.x, wz = pointer.y + cam.scrollY;
      if (!life.last || Math.hypot(life.last.x - wx, life.last.y - wz) > 28) {
        if (life.last && openWater(sc, wx, wz, 4)) addRing(life, wx, wz, 16, 22);
        life.last = { x: wx, y: wz };
      }
    } else life.last = null;
  }
  for (const p of life.papers) if (inView(cam, p.p[2] - p.p[1] * 0.8, 220)) posePaper(sc, p, life.time);

  // Pads in view bob, and dip where a frog lands.
  for (const q of sc.pads) {
    if (!inView(cam, q.z, 80)) continue;
    q.dip *= 1 - Math.min(1, dt * 2.5);
    const bob = Math.sin(life.time * 0.9 + q.seed) * 0.5 - q.dip * 2.5;
    // A landing frog tips a pad a little; the breeze tips it over its upwind edge.
    const tilt = q.dip * (q.tilt ? 0.22 * q.tilt : 0.08 * Math.sin(q.seed));
    if (q.dip < 0.05) q.tilt = 0;
    const rot = [1, 0, 0, 0, Math.cos(tilt), -Math.sin(tilt), 0, Math.sin(tilt), Math.cos(tilt)];
    setBody(sc.pose, q.body, mul3(SH, rot), toWorld([q.x, bob, q.z]));
  }

  // Ripples spread and fade.
  let n = 0;
  life.ripples = life.ripples.filter(r => (r.r += r.speed * dt) < r.max);
  for (const r of life.ripples) {
    if (n >= MAX_RINGS || !inView(cam, r.y, 60)) continue;
    life.rings.set([r.x, r.y, r.r, 1 - r.r / r.max], n * 4);
    n++;
  }
  life.ringN = n;

  // Shadows on the water under anything off it, smaller and fainter the higher it is.
  n = 0;
  for (const p of life.papers) {
    if (n >= MAX_SHADOWS || p.mode === 'park' || p.p[1] < 3 || !inView(cam, p.p[2], 80)) continue;
    const k = 1 / (1 + p.p[1] / 260);
    const w = p.model === 'crane' && p.fold > 0.9 ? 0.55 : p.model === 'frog' && p.fold > 0.9 ? 0.25 : 0.5;
    const flatness = p.fold < 0.1 ? Math.abs(Math.cos(p.pitch)) : 1;
    life.shadows.set([p.p[0], p.p[2], p.S * w * k * flatness, p.S * w * k * 0.62], n * 4);
    n++;
  }
  life.shadowN = n;
};
