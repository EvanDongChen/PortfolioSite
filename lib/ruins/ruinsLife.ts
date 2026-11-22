import {
  Builder, Cam, F, G, IDENTITY, SceneBase, Trail, V3, add, along, clamp, cross, ellipsoid, extendTrail, frameAlong, freshTrail, fromScreen, inView, len,
  norm, overHero, rolledUp, rotX, rotY, rotZ, scl, sphere, steer, sub, toScreen, tube,
} from '../surfelKit';
import type { Altar, Ctx, Plant, RuinsScene } from './ruins';
import { M } from './ruins';

/**
 * The ruins' creatures. The star is the phoenix: crimson and gold, a crest of
 * flame-tipped plumes, broad wings whose long primaries burn at their ends,
 * and a train of five flame streamers that ripple out behind it and shed
 * embers. It glides between the ruins, banking into its turns, circles up
 * over the fire altars on the temple tops, and follows a moving cursor.
 *
 * It sets the jungle alight: any plant it passes close to catches (and every
 * so often it swoops down at one on purpose, or at one you click). A burning
 * plant flames and smokes as the char climbs it from the ground up with a
 * glowing edge; the fire may jump to its neighbours; it's left a black husk,
 * and after a while it sprouts again, small and green, and grows back.
 *
 * Every couple of minutes (or when the phoenix itself is clicked) it burns:
 * it hangs beating its wings as the flames on it rise, flares, and is gone in
 * a burst of fire and ash that sets what's around it alight; then it grows
 * back out of the fire on the nearest altar (or out of its own ash).
 *
 * Macaws sit on the ruins and the canopy in twos and threes and take off
 * round the view when the phoenix or a fire comes near; butterflies dance
 * over the flowering plants and flee the fire, coming back once the flowers
 * have grown again.
 */

const STREAMERS = 5;
const STREAMER_SEGS = 14;
const EMBERS = 26;
const ASH = 40;
const MACAWS = 8;
const BUTTERFLIES = 14;
/** How long a plant burns, lies charred, and takes to grow back. */
const BURN = 3.6;
const CHARRED = 12;
const REGROW = 9;

export interface Phoenix {
  R: number;
  body: number;
  head: number;
  wings: { body: number; side: number }[];
  streamers: number[][];
  pos: V3;
  dir: V3;
  speed: number;
  roll: number;
  trail: Trail;
  flap: number;
  /** The wingbeat's speed and size as they are now, easing towards what the moment wants. */
  flapRateNow: number;
  flapAmpNow: number;
  headTilt: number;
  mode: 'glide' | 'soar' | 'kindle' | 'ash' | 'reborn';
  t: number;
  target: V3;
  targetT: number;
  /** The thermal being ridden: its centre, the angle round it and which way round. */
  thermal: number;
  angle: number;
  turn: number;
  /** Which altar it's to be reborn from (-1: from its own ash). */
  nest: number;
  /** A plant it's swooping at (-1: none), and when it next will. */
  strafe: number;
  strafeIn: number;
  size: number;
  blinkIn: number;
  blinking: number;
}

interface Ember { body: number; age: number; life: number; pos: V3; vel: V3 }

/** How a plant is doing: green, burning, a charred husk, or growing back; and its neighbours, which its fire may jump to. */
export interface PlantState { state: 'green' | 'burning' | 'charred' | 'growing'; t: number; near: number[]; caught: boolean }

export interface Macaw {
  body: number;
  wings: number[];
  tail: number;
  perch: number;
  pos: V3;
  dir: V3;
  mode: 'sit' | 'fly';
  t: number;
  /** While flying: how long it loops round the view (when scared) before making for its new perch. */
  loop: number;
  flap: number;
  look: number;
}

export interface Butterfly { body: number; wings: number[]; flower: number; pos: V3; vel: V3; mode: 'dance' | 'flee'; t: number; phase: number }

export interface RuinsLife {
  phoenix: Phoenix;
  embers: Ember[][];
  emberNext: number[];
  tipLast: V3[];
  ash: Ember[];
  plants: PlantState[];
  /** How many plants are burning now. */
  burning: number;
  macaws: Macaw[];
  butterflies: Butterfly[];
  lastPointer: { x: number; y: number; t: number } | null;
  time: number;
  /** How hot the phoenix is burning (0 to 1), warming the light. */
  blaze: number;
  flash: number;
  /** Set to make the phoenix burn as soon as it can. */
  wantBurn: boolean;
  rebirths: number;
}

type LifeCtx = Ctx & { plants: Plant[]; flowers: V3[]; perches: V3[]; altars: Altar[] };

// ---------------------------------------------------------------- building ---

const buildBody = (B: Builder, R: number, sp: number) => {
  const body = B.body({ kind: 'phoenix', name: 'phoenix', pos: [0, -1e6, 0], radius: R * 3, scale: [1, 1, 1] });
  // Crimson above, a gold breast.
  ellipsoid(B, body, [R * 1.05, R * 0.5, R * 0.5], sp, d => (d[1] > 0.25 && d[0] > -0.4 ? { mat: M.gold, alb: 0.6 - d[1] * 0.1 } : { mat: M.crimson, alb: 0.55 - d[1] * 0.15 + (Math.sin(d[0] * 12 + d[2] * 6) > 0.7 ? 0.12 : 0) }));
  // Its glow, which rises as it kindles.
  B.glowAt([0, 0, 0], R * 2.4, [0.5, 0.18, 0.05], body, G.flicker, 0.3);
  B.glowAt([0, 0, 0], R * 3.6, [0.9, 0.4, 0.1], body, G.gate | G.flicker, 0.7);
  for (let i = 0; i < 10; i++) B.glowAt([(Math.random() - 0.5) * R * 1.6, -R * 0.4, (Math.random() - 0.5) * R * 0.8], R * 0.6, [1, 0.55, 0.15], body, G.gate | G.rain, Math.random(), -R * 2.5);
  return body;
};

const buildHead = (B: Builder, R: number, sp: number, body: number) => {
  const head = B.body({ kind: 'phoenix', name: 'phoenix', pos: [0, 0, 0], attach: { parent: body, offset: [R * 1.1, -R * 0.4, 0] }, params: [0, 0, 0, 0] });
  sphere(B, head, R * 0.42, sp, d => ({ mat: M.crimson, alb: 0.62 - d[1] * 0.12 }));
  // A hooked gold beak.
  tube(B, head, [[R * 0.3, R * 0.02, 0], [R * 0.68, R * 0.08, 0], [R * 0.78, R * 0.24, 0]], u => R * 0.13 * (1 - u * 0.8), sp * 0.7, () => ({ mat: M.gold, alb: 0.7 }));
  // Eyes: a bright gold ring, a dark centre, and a flame-coloured mark sweeping back.
  for (const zs of [-1, 1]) {
    sphere(B, head, R * 0.11, sp * 0.5, () => ({ mat: M.gold, alb: 0.95, flags: F.eye | F.emissive }), [R * 0.18, -R * 0.12, zs * R * 0.36]);
    sphere(B, head, R * 0.05, sp * 0.4, () => ({ mat: M.ink, alb: 0.3, flags: F.eye }), [R * 0.22, -R * 0.12, zs * R * 0.43]);
    ellipsoid(B, head, [R * 0.28, R * 0.05, R * 0.04], sp * 0.5, () => ({ mat: M.gold, alb: 0.85 }), [-R * 0.1, -R * 0.16, zs * R * 0.38]);
  }
  // The crest: plumes sweeping back from the crown, tipped with flame.
  for (let j = 0; j < 5; j++) {
    const zc = (j - 2) * R * 0.1;
    let p: V3 = [-R * 0.05, -R * 0.35, zc];
    let d: V3 = norm([-0.5, -1, zc / R]);
    const L = R * (1.1 + (2 - Math.abs(j - 2)) * 0.3);
    const path: V3[] = [p];
    for (let u = 0; u < L; u += sp * 0.5) {
      d = norm(add(d, [-0.06, 0.04, 0]));
      p = add(p, scl(d, sp * 0.5));
      path.push(p);
    }
    tube(B, head, path, u => R * 0.07 * (1 - u * 0.5), sp * 0.7, u => (u > 0.7 ? { mat: M.flame, alb: 0.6 } : { mat: M.gold, alb: 0.65 }), F.trail);
    ellipsoid(B, head, [R * 0.12, R * 0.12, R * 0.08], sp * 0.5, () => ({ mat: M.flame, alb: 0.8, flags: F.emissive }), path[path.length - 1], F.trail);
  }
  return head;
};

/**
 * A wing, reaching out along local +z (or -z): crimson coverts at the root,
 * gold secondaries, then long primaries fanned at the tip, burning at their ends.
 */
const buildWing = (B: Builder, R: number, sp: number, body: number, side: number) => {
  const wing = B.body({ kind: 'wing', name: 'phoenix', pos: [0, 0, 0], attach: { parent: body, offset: [R * 0.15, -R * 0.3, side * R * 0.35] } });
  const span = R * 3.3;
  // The arm of the wing: a broad, flattened sweep.
  ellipsoid(B, wing, [R * 0.55, R * 0.12, span * 0.3], sp, d => ({ mat: d[0] > 0.2 ? M.crimson : M.gold, alb: 0.55 - d[1] * 0.2 }), [0, 0, side * span * 0.28], F.twoSided);
  // Secondaries: feathers hanging back from the arm.
  for (let i = 0; i < 6; i++) {
    const zc = side * span * (0.08 + i * 0.09);
    ellipsoid(B, wing, [R * 0.6, R * 0.05, R * 0.16], sp * 0.8, d => ({ mat: d[0] < -0.5 ? M.flame : M.gold, alb: 0.6 - d[1] * 0.1 }), [-R * 0.5, R * 0.02, zc], F.twoSided);
  }
  // Primaries: long feathers fanned out at the tip, their ends burning.
  for (let i = 0; i < 6; i++) {
    const a = -0.25 - i * 0.2;
    const root: V3 = [-R * 0.1, 0, side * span * 0.55];
    const dirv: V3 = norm([Math.sin(a) * 0.9, 0, side * Math.cos(a)]);
    const L = R * (1.4 + (i < 3 ? i * 0.2 : (5 - i) * 0.2));
    const path: V3[] = [root, add(root, scl(dirv, L * 0.5)), add(root, scl(dirv, L))];
    tube(B, wing, path, u => R * 0.09 * (1 - u * 0.4), sp * 0.8, u => (u > 0.68 ? { mat: M.flame, alb: 0.55 + u * 0.2 } : u > 0.35 ? { mat: M.gold, alb: 0.6 } : { mat: M.crimson, alb: 0.55 }), F.twoSided);
    B.glowAt(path[2], R * 0.45, [0.55, 0.22, 0.05], wing, G.flicker, Math.random());
  }
  return wing;
};

/** A streamer of the train: flat, ribbon-like feather segments, crimson through gold to a burning eye at the end. */
const buildStreamers = (B: Builder, R: number, sp: number) => {
  const all: number[][] = [];
  for (let k = 0; k < STREAMERS; k++) {
    const segs: number[] = [];
    for (let i = 0; i < STREAMER_SEGS; i++) {
      const u = i / (STREAMER_SEGS - 1);
      const w = R * (0.14 + 0.1 * Math.sin(Math.PI * u) + (u > 0.88 ? 0.16 : 0));
      const body = B.body({ kind: 'streamer', name: 'phoenix', pos: [0, -1e6, 0], radius: R });
      const last = i === STREAMER_SEGS - 1;
      ellipsoid(B, body, [R * 0.5, w * 0.35, w], sp, d => {
        if (last) return Math.hypot(d[0], d[2]) < 0.45 ? { mat: M.crimson, alb: 0.55 } : { mat: M.flame, alb: 0.6 + d[0] * 0.1, flags: F.emissive };
        return { mat: u > 0.6 ? M.flame : u > 0.25 ? M.gold : M.crimson, alb: 0.55 - d[1] * 0.15 + (u > 0.6 ? 0.1 : 0) };
      }, [0, 0, 0], F.twoSided);
      if (u > 0.5) B.glowAt([0, 0, 0], w * 2.2, [0.6, 0.25, 0.05], body, G.flicker, Math.random());
      segs.push(body);
    }
    all.push(segs);
  }
  return all;
};

/** A scarlet macaw: red, with yellow and blue bands on its wings, a long tail, a pale face and a dark hooked beak. */
const buildMacaw = (B: Builder, r: number, sp: number) => {
  const body = B.body({ kind: 'macaw', name: 'macaw', pos: [0, -1e6, 0], radius: r * 3 });
  ellipsoid(B, body, [r * 0.75, r * 0.42, r * 0.4], sp, d => ({ mat: M.red, alb: 0.55 - d[1] * 0.15 }));
  sphere(B, body, r * 0.32, sp, d => ({ mat: d[0] > 0.3 && d[1] > -0.3 ? M.face : M.red, alb: 0.6 - d[1] * 0.1 }), [r * 0.7, -r * 0.3, 0]);
  tube(B, body, [[r * 0.95, -r * 0.3, 0], [r * 1.15, -r * 0.2, 0], [r * 1.12, -r * 0.05, 0]], u => r * 0.13 * (1 - u * 0.7), sp * 0.6, () => ({ mat: M.ink, alb: 0.6 }));
  for (const zs of [-1, 1]) sphere(B, body, r * 0.06, sp * 0.4, () => ({ mat: M.ink, alb: 0.3 }), [r * 0.82, -r * 0.4, zs * r * 0.24]);
  const tail = B.body({ kind: 'macawtail', name: 'macaw', pos: [0, 0, 0], attach: { parent: body, offset: [-r * 0.6, 0, 0] } });
  for (const zs of [-1, 1]) tube(B, tail, [[0, 0, zs * r * 0.05], [-r * 1.1, r * 0.15, zs * r * 0.12], [-r * 2, r * 0.35, zs * r * 0.1]], u => r * 0.12 * (1 - u * 0.6), sp * 0.6, u => ({ mat: u > 0.6 ? M.blue : M.red, alb: 0.55 }));
  const wings: number[] = [];
  for (const side of [-1, 1]) {
    const w = B.body({ kind: 'macawwing', name: 'macaw', pos: [0, 0, 0], attach: { parent: body, offset: [r * 0.1, -r * 0.2, side * r * 0.3] } });
    // Red at the shoulder, a yellow band, then blue flight feathers.
    tube(B, w, [[0, 0, 0], [-r * 0.2, 0, side * r * 0.8], [-r * 0.7, 0, side * r * 1.6]], u => r * 0.32 * (1 - u * 0.5), sp * 0.6, u => ({ mat: u < 0.3 ? M.red : u < 0.5 ? M.yellow : M.blue, alb: 0.55 }));
    wings.push(w);
  }
  return { body, wings, tail };
};

/** A butterfly: two pairs of wings that open and shut, in morpho blue, orange or yellow. */
const buildButterfly = (B: Builder, r: number, sp: number, mat: number) => {
  const body = B.body({ kind: 'butterfly', name: 'butterfly', pos: [0, -1e6, 0], radius: r * 2 });
  ellipsoid(B, body, [r * 0.45, r * 0.08, r * 0.08], sp, () => ({ mat: M.ink, alb: 0.5 }));
  const wings: number[] = [];
  for (const side of [-1, 1]) {
    const w = B.body({ kind: 'bfwing', name: 'butterfly', pos: [0, 0, 0], attach: { parent: body, offset: [0, 0, side * r * 0.05] } });
    ellipsoid(B, w, [r * 0.42, r * 0.04, r * 0.55], sp * 0.6, d => ({ mat: Math.hypot(d[0], d[2]) > 0.8 ? M.ink : mat, alb: 0.65 + d[0] * 0.1 }), [r * 0.15, 0, side * r * 0.55], F.twoSided);
    ellipsoid(B, w, [r * 0.3, r * 0.04, r * 0.38], sp * 0.6, d => ({ mat: Math.hypot(d[0], d[2]) > 0.8 ? M.ink : mat, alb: 0.55 }), [-r * 0.25, 0, side * r * 0.4], F.twoSided);
    wings.push(w);
  }
  return { body, wings };
};

export const populateLife = (B: Builder, ctx: LifeCtx): RuinsLife => {
  const { rand, s, f, viewH } = ctx;
  const R = 30 * s;
  const sp = ctx.sp(0) * 0.75;
  const body = buildBody(B, R, sp);
  const head = buildHead(B, R, sp, body);
  const wings = [-1, 1].map(side => ({ body: buildWing(B, R, sp, body, side), side }));
  const streamers = buildStreamers(B, R, sp);
  const z = -0.12 * f;
  // In the opening view it's already on the wing, gliding across the top right.
  const start = ctx.at(0.8, viewH * 0.28, z);
  const dir = norm([-1, 0.15, 0]);
  const phoenix: Phoenix = {
    R, body, head, wings, streamers, pos: start, dir, speed: 160 * s, roll: 0,
    trail: freshTrail(start, dir, R * 14), flap: 0, flapRateNow: 2.5, flapAmpNow: 0.1, headTilt: 0, mode: 'glide', t: 0, target: ctx.at(0.88, viewH * 0.6, z), targetT: 0,
    thermal: -1, angle: 0, turn: 1, nest: -1, strafe: -1, strafeIn: 8, size: 1, blinkIn: 2, blinking: 0,
  };
  const embers: Ember[][] = [];
  for (let k = 0; k < STREAMERS; k++) {
    const pool: Ember[] = [];
    for (let i = 0; i < EMBERS; i++) {
      const b = B.body({ kind: 'ember', name: 'ember', pos: [0, -1e6, 0], params: [0, 0, 0, 0] });
      B.glowAt([0, 0, 0], R * 0.42, [1, 0.5, 0.12], b, G.gate, rand());
      B.glowAt([0, 0, 0], R * 0.18, [1, 0.9, 0.5], b, G.gate, rand());
      pool.push({ body: b, age: 99, life: 1, pos: [0, 0, 0], vel: [0, 0, 0] });
    }
    embers.push(pool);
  }
  const ash: Ember[] = [];
  for (let i = 0; i < ASH; i++) {
    const b = B.body({ kind: 'ash', name: 'ash', pos: [0, -1e6, 0], params: [0, 0, 0, 0], scale: [0, 0, 0] });
    ellipsoid(B, b, [R * 0.13, R * 0.04, R * 0.1], sp * 0.6, d => ({ mat: i % 4 === 0 ? M.ember : M.ash, alb: 0.6 - d[1] * 0.2, flags: i % 4 === 0 ? F.emissive : 0 }));
    if (i % 3 === 0) B.glowAt([0, 0, 0], R * 0.35, [0.8, 0.3, 0.08], b, G.gate, rand());
    ash.push({ body: b, age: 99, life: 1, pos: [0, 0, 0], vel: [0, 0, 0] });
  }
  // Each plant's state, and its neighbours close enough for a fire to jump to.
  const plants: PlantState[] = ctx.plants.map((p, i) => ({
    state: 'green', t: 0, caught: false,
    near: ctx.plants.map((q, j) => j).filter(j => j !== i && len(sub(ctx.plants[j].mid, p.mid)) < (p.r + ctx.plants[j].r) * 1.25 + 10),
  }));
  // Macaws in twos and threes on the perches.
  const macaws: Macaw[] = [];
  const perchOrder = ctx.perches.map((_, i) => i).sort(() => rand() - 0.5);
  for (let i = 0; i < Math.min(MACAWS, ctx.perches.length); i++) {
    const m = buildMacaw(B, R * 0.5, sp);
    const perch = perchOrder[Math.floor(i / 2) % perchOrder.length];
    macaws.push({ ...m, perch, pos: [...ctx.perches[perch]] as V3, dir: [rand() < 0.5 ? 1 : -1, 0, 0], mode: 'sit', t: rand() * 3, loop: 0, flap: rand() * 6, look: 0 });
  }
  // Butterflies over the flowering plants.
  const butterflies: Butterfly[] = [];
  const flowering = ctx.plants.map((p, i) => i).filter(i => ctx.plants[i].flowers);
  for (let i = 0; i < Math.min(BUTTERFLIES, flowering.length * 2); i++) {
    const flower = flowering[i % flowering.length];
    const mat = [M.blue, M.red, M.yellow][i % 3];
    const bf = buildButterfly(B, R * (mat === M.blue ? 0.42 : 0.32), sp, mat);
    butterflies.push({ ...bf, flower, pos: [...ctx.plants[flower].mid] as V3, vel: [0, 0, 0], mode: 'dance', t: 0, phase: rand() * 10 });
  }
  return {
    phoenix, embers, emberNext: new Array(STREAMERS).fill(0), tipLast: new Array(STREAMERS).fill(null).map(() => [...start] as V3), ash,
    plants, burning: 0, macaws, butterflies,
    lastPointer: null, time: 0, blaze: 0, flash: 0, wantBurn: false, rebirths: 0,
  };
};

// -------------------------------------------------------------- behaviour ---

let rng = Math.random;
const UP: V3 = [0, -1, 0];

/** A spot in the visitor's view, over the ruins in the gutters or the open air between, clear of the hero. */
const viewSpot = (scene: SceneBase, cam: Cam, from?: V3): V3 => {
  const f = scene.focal;
  const start = from ? toScreen(scene, cam, from) : null;
  let spot: V3 = [0, 0, 0];
  for (let i = 0; i < 16; i++) {
    const z = -(0.04 + rng() * 0.2) * f;
    const side = rng();
    const sx = side < 0.42 ? 0.1 + rng() * 0.12 : side < 0.84 ? 0.78 + rng() * 0.12 : 0.3 + rng() * 0.4;
    const sy = (0.18 + rng() * 0.6) * cam.viewH;
    spot = fromScreen(scene, cam, sx * cam.viewW, sy, z);
    let clear = !overHero(cam, sx * cam.viewW, sy);
    if (clear && start) for (let k = 1; k < 6 && clear; k++) clear = !overHero(cam, start[0] + (sx * cam.viewW - start[0]) * k / 6, start[1] + (sy - start[1]) * k / 6);
    if (clear) break;
  }
  return spot;
};

/** The altar nearest the middle of the view that's in it, or -1. */
const nestInView = (scene: RuinsScene, cam: Cam) => {
  let best = -1, bestD = Infinity;
  scene.altars.forEach((a, i) => {
    if (!inView(scene, cam, a.top, -30)) return;
    const [x, y] = toScreen(scene, cam, a.top);
    if (overHero(cam, x, y)) return;
    const d = Math.abs(y - cam.viewH / 2);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
};

/** Sets plant `i` alight, if it's green. */
export const ignite = (scene: RuinsScene, i: number) => {
  const st = scene.life.plants[i];
  if (!st || st.state !== 'green') return false;
  st.state = 'burning'; st.t = 0; st.caught = false;
  return true;
};

/** Green plants in view (and clear of the hero), for the phoenix to swoop at. */
const plantsInView = (scene: RuinsScene, cam: Cam) => scene.plants.map((_, i) => i).filter(i => {
  const p = scene.plants[i];
  if (scene.life.plants[i].state !== 'green' || p.kind === 'vine') return false;
  if (!inView(scene, cam, p.mid, -40)) return false;
  const [x, y] = toScreen(scene, cam, p.mid);
  return !overHero(cam, x, y);
});

/** Starts the burning: it slows, hangs flapping, and the fire on it rises. */
export const kindle = (scene: RuinsScene) => {
  const ph = scene.life.phoenix;
  if (ph.mode === 'kindle' || ph.mode === 'ash' || ph.mode === 'reborn') return;
  ph.mode = 'kindle'; ph.t = 0;
  scene.life.wantBurn = false;
};

const burstAsh = (life: RuinsLife, at: V3) => {
  const R = life.phoenix.R;
  for (const a of life.ash) {
    const ang = rng() * Math.PI * 2;
    const out: V3 = [Math.cos(ang), Math.sin(ang) * 0.6 - 0.3, (rng() - 0.5) * 0.6];
    a.pos = add(at, scl(out, R * 0.4 * rng()));
    a.vel = scl(out, R * (2 + rng() * 5));
    a.age = 0;
    a.life = 3 + rng() * 2.5;
  }
};

const stepPhoenix = (scene: RuinsScene, life: RuinsLife, dt: number, cam: Cam, pointer: { x: number; y: number } | null) => {
  const ph = life.phoenix;
  const R = ph.R;
  const f = scene.focal;
  ph.t += dt;
  let flapRate = 0;
  let flapAmp = 0;
  // Wings held a little up when gliding: a dihedral.
  let hold = 0.25;
  let goal: V3 | null = null;
  let speedWant = 170 * R / 30;

  if (pointer && (!life.lastPointer || Math.hypot(pointer.x - life.lastPointer.x, pointer.y - life.lastPointer.y) > 3)) life.lastPointer = { x: pointer.x, y: pointer.y, t: life.time };
  const cursor = life.lastPointer && pointer && life.time - life.lastPointer.t < 3 && !overHero(cam, pointer.x, pointer.y) ? fromScreen(scene, cam, pointer.x, pointer.y, -0.1 * f) : null;

  if (ph.mode === 'glide') {
    ph.targetT += dt;
    if (life.wantBurn && inView(scene, cam, ph.pos, -40)) kindle(scene);
    if (cursor) {
      // Over to the cursor, circling round it.
      const a = life.time * 1.2;
      ph.target = add(cursor, [Math.cos(a) * R * 4, Math.sin(a) * R * 1.5, Math.sin(a) * R * 2]);
    } else if (ph.strafe >= 0) {
      // Swooping at a plant: straight for it, and away once it's alight.
      ph.target = scene.plants[ph.strafe].mid;
      if (life.plants[ph.strafe].state !== 'green' || ph.targetT > 6) { ph.strafe = -1; ph.target = viewSpot(scene, cam, ph.pos); ph.targetT = 0; }
    } else if (ph.targetT > 7 || len(sub(ph.target, ph.pos)) < R * 3 || !inView(scene, cam, ph.target, -20)) {
      // Next: circle up over an altar in view now and then; else somewhere else over the ruins.
      const th = scene.altars.map((a, i) => ({ a, i })).filter(({ a }) => inView(scene, cam, a.top, -60) && !overHero(cam, ...toScreen(scene, cam, a.top)));
      if (th.length && rng() < 0.4) {
        const pick = th[Math.floor(rng() * th.length)];
        ph.mode = 'soar'; ph.t = 0; ph.thermal = pick.i;
        ph.angle = Math.atan2(ph.pos[2] - pick.a.top[2], ph.pos[0] - pick.a.top[0]);
        ph.turn = rng() < 0.5 ? 1 : -1;
      } else {
        ph.target = viewSpot(scene, cam, ph.pos);
        ph.targetT = 0;
      }
    }
    // Every so often it swoops at a plant to set it alight.
    ph.strafeIn -= dt;
    if (ph.strafeIn <= 0 && ph.strafe < 0 && !cursor) {
      const cands = plantsInView(scene, cam);
      ph.strafeIn = 9 + rng() * 9;
      if (cands.length) { ph.strafe = cands[Math.floor(rng() * cands.length)]; ph.targetT = 0; }
    }
    goal = norm(sub(ph.target, ph.pos));
    // Flaps to climb, glides to descend.
    const climb = -goal[1];
    flapRate = climb > 0.15 ? 6.5 : 2.5;
    flapAmp = climb > 0.15 ? 0.85 : Math.max(0, Math.sin(life.time * 0.7)) > 0.6 ? 0.55 : 0.08;
    speedWant = ph.strafe >= 0 ? 300 * R / 30 : clamp(len(sub(ph.target, ph.pos)) * 0.9, 120 * R / 30, 260 * R / 30);
  } else if (ph.mode === 'soar') {
    // Round and up the thermal on still wings, banked hard into the turn.
    const al = scene.altars[ph.thermal].top;
    const th = { x: al[0], y: al[1] - R * 2, z: al[2] };
    ph.angle += ph.turn * dt * 0.95;
    const r = R * 4.2;
    const centre: V3 = [th.x, th.y - ph.t * 34, th.z];
    const next: V3 = [centre[0] + Math.cos(ph.angle + ph.turn * 0.5) * r, Math.min(centre[1], ph.pos[1]), centre[2] + Math.sin(ph.angle + ph.turn * 0.5) * r * 0.9];
    goal = norm(sub(next, ph.pos));
    flapRate = 2; flapAmp = 0.03; hold = 0.35;
    speedWant = 150 * R / 30;
    const [, sy] = toScreen(scene, cam, ph.pos);
    if (ph.t > 9 || sy < cam.viewH * 0.12 || cursor) { ph.mode = 'glide'; ph.targetT = 99; }
    if (life.wantBurn) kindle(scene);
  } else if (ph.mode === 'kindle') {
    // Hanging in the air, beating its wings, the flames climbing it.
    const u = Math.min(1, ph.t / 2.6);
    goal = norm([ph.dir[0], -0.6, ph.dir[2] * 0.3]);
    speedWant = 20;
    flapRate = 9 + u * 6; flapAmp = 1;
    life.blaze = u;
    if (u >= 1) {
      ph.mode = 'ash'; ph.t = 0;
      life.flash = 1;
      burstAsh(life, ph.pos);
      // Its burst sets alight what's round it.
      scene.plants.forEach((p, i) => { if (len(sub(p.mid, ph.pos)) < R * 6 + p.r) ignite(scene, i); });
      // Reborn from the nearest altar in view, or else from its own ash, in the air.
      ph.nest = nestInView(scene, cam);
    }
  } else if (ph.mode === 'ash') {
    // Gone: only ash drifting down, and the nest's embers brightening.
    speedWant = 0;
    life.blaze = Math.max(0, 1 - ph.t * 1.5);
    if (ph.t > 3.2) {
      ph.mode = 'reborn'; ph.t = 0;
      if (ph.nest >= 0) {
        const a = scene.altars[ph.nest];
        ph.target = add(a.top, [0, -R * 0.4, 0]);
        ph.dir = norm([a.top[0] > scene.viewW / 2 ? -1 : 1, -0.5, 0.1]);
      } else {
        ph.target = add(ph.pos, [0, R * 2, 0]);
      }
      ph.pos = [...ph.target] as V3;
      ph.trail = freshTrail(ph.pos, ph.dir, R * 2);
    }
  } else {
    // Rising from the nest out of a column of flame, growing as it goes.
    const u = Math.min(1, ph.t / 2.8);
    const base = ph.nest >= 0 ? add(scene.altars[ph.nest].top, [0, -R * 0.4, 0]) : ph.target;
    ph.pos = add(base, scl(UP, R * 3.2 * u * u));
    goal = norm([ph.dir[0], -0.8, ph.dir[2]]);
    speedWant = 0;
    flapRate = 8; flapAmp = 0.9 * u;
    life.blaze = 0.5 * (1 - u);
    if (u >= 1) {
      ph.mode = 'glide'; ph.t = 0; ph.targetT = 99;
      ph.speed = 120 * R / 30;
      life.rebirths++;
    }
  }

  const alive = ph.mode !== 'ash';
  ph.size = ph.mode === 'reborn' ? Math.max(0.02, Math.min(1, ph.t / 2.8) ** 0.8) : ph.mode === 'ash' ? 0 : ph.mode === 'kindle' ? 1 + Math.min(1, ph.t / 2.6) * 0.12 : 1;
  if (goal) {
    // Keep out of the hero's words.
    const [hx, hy] = toScreen(scene, cam, add(ph.pos, scl(ph.dir, R * 4)));
    if (ph.mode === 'glide' && overHero(cam, hx, hy)) goal = norm(add(goal, cam.viewW < 640 ? [0, -1.6, 0] : [1.6, 0, 0]));
    const across = cross(ph.dir, [0, -1, 0]);
    const side: V3 = len(across) > 0.05 ? norm(across) : [0, 0, 0];
    const bank = clamp((side[0] * goal[0] + side[1] * goal[1] + side[2] * goal[2]) * 2, -1, 1) * (ph.mode === 'soar' ? 1.2 : 0.8);
    ph.roll += (bank - ph.roll) * Math.min(1, dt * 2.5);
    ph.dir = steer(ph.dir, goal, (ph.mode === 'soar' ? 2.4 : 1.6) * dt);
    // Never near straight up or down, where which way it faces round would spin.
    if (Math.abs(ph.dir[1]) > 0.7) {
      const flat = Math.hypot(ph.dir[0], ph.dir[2]) || 1e-3;
      const k = Math.sqrt(1 - 0.49) / flat;
      ph.dir = [ph.dir[0] * k, Math.sign(ph.dir[1]) * 0.7, ph.dir[2] * k];
    }
  }
  ph.speed += (speedWant - ph.speed) * Math.min(1, dt * 1.5);
  if (ph.mode !== 'reborn' && ph.mode !== 'ash') {
    ph.pos = add(ph.pos, scl(ph.dir, ph.speed * dt));
    // The thermal carries it up as it circles.
    if (ph.mode === 'soar') ph.pos[1] -= 34 * dt;
    // Each wingbeat lifts it a little.
    ph.pos[1] -= Math.max(0, Math.sin(ph.flap)) * ph.flapAmpNow * R * 0.6 * dt * ph.flapRateNow * 0.3;
  }
  ph.pos[2] = clamp(ph.pos[2], -0.5 * f, 0.12 * f);
  // Ease the wingbeat rather than switching it, so the wings never jump.
  ph.flapRateNow += (flapRate - ph.flapRateNow) * Math.min(1, dt * 3);
  ph.flapAmpNow += (flapAmp - ph.flapAmpNow) * Math.min(1, dt * 2.5);
  ph.flap += dt * ph.flapRateNow;

  // Pose it: level-ish on its heading, banked.
  // Pitch is limited so it never points straight up or down; otherwise the body simply follows its heading.
  const flat = Math.hypot(ph.dir[0], ph.dir[2]) || 1e-3;
  const pitch = clamp(Math.atan2(-ph.dir[1], flat), -0.6, 0.6);
  const face = norm([(ph.dir[0] / flat) * Math.cos(pitch), -Math.sin(pitch), (ph.dir[2] / flat) * Math.cos(pitch)]);
  const rot = frameAlong(face, rolledUp(face, ph.roll));
  const { bodies } = scene;
  const k = ph.size;
  bodies[ph.body].live = { c: [...ph.pos] as V3, rot };
  bodies[ph.body].scale = alive ? [k, k, k] : [0, 0, 0];
  bodies[ph.body].params = [0, 0, Math.max(life.blaze, ph.mode === 'reborn' ? 1 - Math.min(1, ph.t / 2.8) : 0), 0];
  const beat = Math.sin(ph.flap) * ph.flapAmpNow;
  for (const w of ph.wings) bodies[w.body].live = { c: [0, 0, 0], rot: rotX(w.side * (beat * 1.1 - hold)) };
  ph.headTilt += ((ph.mode === 'kindle' ? -0.5 : 0) - ph.headTilt) * Math.min(1, dt * 3);
  bodies[ph.head].live = { c: [0, 0, 0], rot: rotZ(Math.sin(life.time * 1.3) * 0.08 + ph.headTilt) };
  ph.blinkIn -= dt;
  if (ph.blinkIn <= 0) { ph.blinking = 0.14; ph.blinkIn = 3 + rng() * 4; }
  ph.blinking = Math.max(0, ph.blinking - dt);
  bodies[ph.head].params = [0.06, R * 0.1, ph.blinking > 0 ? 1 : 0, 0];

  // The train: five streamers following the tail's path, splayed and rippling, shedding embers.
  const root = add(ph.pos, rotateBy(rot, [-R * 0.95 * k, -R * 0.05 * k, 0]));
  extendTrail(ph.trail, root, 0, R * 16);
  const sideB: V3 = [rot[2], rot[5], rot[8]];
  const upB: V3 = [-rot[1], -rot[4], -rot[7]];
  for (let s = 0; s < STREAMERS; s++) {
    const segs = ph.streamers[s];
    const spreadA = (s - (STREAMERS - 1) / 2) / ((STREAMERS - 1) / 2);
    let prev = ph.trail[ph.trail.length - 1].p;
    for (let i = 0; i < segs.length; i++) {
      const u = (i + 1) / segs.length;
      const P = along(ph.trail, (i + 0.6) * R * 0.82 * k).p;
      const wave = Math.sin(life.time * 3 - u * 6 + s * 1.1) * R * 0.6 * u * k;
      const fan = add(scl(sideB, spreadA * R * 1.6 * u * k + wave * 0.5), scl(upB, -spreadA * spreadA * R * 0.8 * u * k + wave - u * u * R * 0.8 * k));
      const c = add(P, fan);
      const fwd = sub(prev, c);
      bodies[segs[i]].live = { c, rot: frameAlong(len(fwd) > 1e-3 ? fwd : ph.dir) };
      bodies[segs[i]].scale = alive ? [k, k, k] : [0, 0, 0];
      prev = c;
    }
    // Embers shed from the streamer's end.
    if (alive && len(sub(prev, life.tipLast[s])) > R * 0.7) {
      const e = life.embers[s][life.emberNext[s]];
      life.emberNext[s] = (life.emberNext[s] + 1) % EMBERS;
      e.age = 0; e.life = 1.4 + rng() * 1.2;
      e.pos = [...prev] as V3;
      e.vel = [(rng() - 0.5) * 20, -20 - rng() * 30, 0];
      life.tipLast[s] = [...prev] as V3;
    }
  }
  // Whatever it passes close to catches.
  if (alive && ph.mode !== 'reborn') {
    for (let i = 0; i < scene.plants.length; i++) {
      const p = scene.plants[i];
      if (life.plants[i].state !== 'green') continue;
      const d = p.kind === 'vine' ? Math.hypot(ph.pos[0] - p.mid[0], (ph.pos[1] - p.mid[1]) * 0.5, ph.pos[2] - p.mid[2]) : len(sub(ph.pos, p.mid));
      if (d < p.r * 0.9 + R * 1.3) ignite(scene, i);
    }
  }
};

const rotateBy = (m: number[], v: V3): V3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];

const stepParticles = (scene: RuinsScene, life: RuinsLife, dt: number) => {
  for (const pool of life.embers) {
    for (const e of pool) {
      const b = scene.bodies[e.body];
      if (e.age >= e.life) { if (b.params && b.params[2] !== 0) b.params = [0, 0, 0, 0]; continue; }
      e.age += dt;
      e.pos = add(e.pos, scl(e.vel, dt));
      e.vel = scl(e.vel, 1 - dt * 0.5);
      const u = e.age / e.life;
      b.live = { c: e.pos, rot: IDENTITY };
      b.params = [0, 0, Math.min(1, e.age * 8) * (1 - u) ** 1.5, 0];
    }
  }
  const R = life.phoenix.R;
  for (const a of life.ash) {
    const b = scene.bodies[a.body];
    if (a.age >= a.life) { b.scale = [0, 0, 0]; b.params = [0, 0, 0, 0]; continue; }
    a.age += dt;
    // Ash slows quickly and then drifts down, swaying.
    a.vel = add(scl(a.vel, 1 - dt * 2.2), [Math.sin(life.time * 2 + a.body) * R * 0.6 * dt, R * 1.2 * dt, 0]);
    a.pos = add(a.pos, scl(a.vel, dt));
    const u = a.age / a.life;
    const k = Math.max(0.01, 1 - u * u);
    b.live = { c: a.pos, rot: rotZ(life.time * 3 + a.body) };
    b.scale = [k, k, k];
    b.params = [0, 0, (1 - u) * 0.9, 0];
  }
  life.flash = Math.max(0, life.flash - dt * 2.2);
  // The altars' fires: steady, flaring while one waits for the phoenix.
  const ph = life.phoenix;
  scene.altars.forEach((a, i) => {
    const waiting = i === ph.nest && (ph.mode === 'ash' || ph.mode === 'reborn');
    scene.bodies[a.body].params = [0, 0, waiting ? (ph.mode === 'ash' ? 0.4 + Math.min(0.6, ph.t / 3) : 1) : 0.4 + Math.sin(life.time * 2.1 + i) * 0.08, 0];
  });
};

/**
 * The plants: burning ones flame and smoke as the char climbs them and may set
 * their neighbours alight; charred ones smoulder and wait; then they sprout
 * small and green and grow back. Vines sway all the while.
 */
const stepPlants = (scene: RuinsScene, life: RuinsLife, dt: number) => {
  let burning = 0;
  for (let i = 0; i < scene.plants.length; i++) {
    const p = scene.plants[i];
    const st = life.plants[i];
    const b = scene.bodies[p.body];
    if (p.kind === 'vine') b.live = { c: p.base, rot: rotZ(Math.sin(life.time * 1.1 + i * 1.7) * 0.05) };
    if (st.state === 'green') continue;
    if (st.state !== 'burning') scene.bodies[p.flame].scale = [0, 0, 0];
    st.t += dt;
    let char = 0, flame = 0, smoke = 0, size = 1;
    if (st.state === 'burning') {
      burning++;
      const u = Math.min(1, st.t / BURN);
      char = Math.min(1, u * 1.15);
      flame = Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)) ** 0.5;
      smoke = Math.min(1, st.t * 1.5);
      // Partway through, the fire reaches across to its neighbours (not always).
      if (!st.caught && st.t > BURN * 0.4) {
        st.caught = true;
        for (const j of st.near) if (rng() < 0.45) ignite(scene, j);
      }
      if (st.t >= BURN) { st.state = 'charred'; st.t = 0; }
    } else if (st.state === 'charred') {
      char = 1;
      smoke = Math.max(0, 1 - st.t / 4) * 0.8;
      size = 1 - Math.min(1, st.t) * 0.12;
      if (st.t >= CHARRED) { st.state = 'growing'; st.t = 0; }
    } else {
      // Sprouting again from the foot, small and green, and growing to full size.
      const u = Math.min(1, st.t / REGROW);
      size = 0.08 + 0.92 * (1 - (1 - u) ** 2);
      if (u >= 1) { st.state = 'green'; st.t = 0; size = 1; }
    }
    b.extra = [char, p.h, 0, 0];
    b.params = [b.params?.[0] ?? 0, b.params?.[1] ?? 0, flame, b.params?.[3] ?? 0];
    b.scale = [size, size, size];
    scene.bodies[p.smoke].params = [0, 0, smoke, 0];
    // The flames lick: their height jitters from frame to frame.
    const fl = flame > 0.02 ? flame * (0.85 + rng() * 0.35) : 0;
    scene.bodies[p.flame].scale = [Math.min(1, flame * 1.2), fl, Math.min(1, flame * 1.2)];
  }
  life.burning = burning;
};

/** Whether something near `p` is dangerous to a small creature: the phoenix, or a fire. */
const danger = (scene: RuinsScene, life: RuinsLife, p: V3, reach: number) => {
  const ph = life.phoenix;
  if (ph.mode !== 'ash' && len(sub(ph.pos, p)) < reach) return true;
  if (life.burning === 0) return false;
  for (let i = 0; i < scene.plants.length; i++) {
    if (life.plants[i].state === 'burning' && len(sub(scene.plants[i].mid, p)) < reach * 0.7 + scene.plants[i].r) return true;
  }
  return false;
};

const stepMacaws = (scene: RuinsScene, life: RuinsLife, dt: number, cam: Cam) => {
  const R = life.phoenix.R;
  for (const m of life.macaws) {
    m.t += dt;
    const home = scene.perches[m.perch];
    if (m.mode === 'sit') {
      m.pos = [...home] as V3;
      const scared = danger(scene, life, m.pos, R * 7);
      // Off when frightened, and now and then for no reason at all.
      if (scared || m.t > 9 + (m.body % 7)) {
        m.mode = 'fly'; m.t = 0; m.loop = scared ? 3 + rng() * 2 : 0.5;
        // A new perch, in view if there is one, away from the trouble.
        const opts = scene.perches.map((_, i) => i).filter(i => i !== m.perch && inView(scene, cam, scene.perches[i], -20) && !danger(scene, life, scene.perches[i], R * 8));
        m.perch = opts.length ? opts[Math.floor(rng() * opts.length)] : (m.perch + 1) % scene.perches.length;
        m.dir = norm([m.dir[0] || 1, -1.5, 0]);
      }
    } else {
      // A loop round the view first if frightened, then to the new perch.
      m.loop -= dt;
      const target = m.loop > 0 ? add(m.pos, add(scl(m.dir, R * 4), [Math.sin(life.time * 1.3 + m.body) * R * 3, -R, 0])) : add(scene.perches[m.perch], [0, -R * 0.3, 0]);
      const goal = norm(sub(target, m.pos));
      m.dir = steer(m.dir, goal, 3.2 * dt);
      const speed = 230 * R / 30;
      m.pos = add(m.pos, scl(m.dir, speed * dt));
      if (m.loop <= 0 && len(sub(scene.perches[m.perch], m.pos)) < R * 0.9) { m.mode = 'sit'; m.t = rng() * 3; m.dir = [m.dir[0] >= 0 ? 1 : -1, 0, 0]; }
    }
    // Pose: upright on a perch, level in flight; wings folded or beating.
    const flying = m.mode === 'fly';
    const fwd: V3 = flying ? norm([m.dir[0] || 0.01, clamp(m.dir[1], -0.5, 0.5), m.dir[2] * 0.5]) : norm([m.dir[0] >= 0 ? 0.5 : -0.5, -0.85, 0.05]);
    scene.bodies[m.body].live = { c: [m.pos[0], m.pos[1] - (flying ? 0 : R * 0.3), m.pos[2]], rot: frameAlong(fwd) };
    m.flap += dt * (flying ? 12 : 0);
    m.wings.forEach((w, s) => {
      const side = s ? 1 : -1;
      scene.bodies[w].live = { c: [0, 0, 0], rot: flying ? rotX(side * (Math.sin(m.flap) * 0.9 - 0.1)) : rotY(-side * Math.PI * 0.45) };
    });
    // On a perch the tail hangs; in flight it streams.
    scene.bodies[m.tail].live = { c: [0, 0, 0], rot: rotZ(flying ? Math.sin(m.flap * 0.5) * 0.1 : Math.sin(life.time * 0.8 + m.body) * 0.06) };
  }
};

const stepButterflies = (scene: RuinsScene, life: RuinsLife, dt: number, cam: Cam) => {
  const R = life.phoenix.R;
  for (const bf of life.butterflies) {
    bf.t += dt;
    const p = scene.plants[bf.flower];
    const st = life.plants[bf.flower];
    const unsafe = st.state !== 'green' || danger(scene, life, p.mid, R * 4);
    let target: V3;
    if (bf.mode === 'dance') {
      // A loose, looping dance over the flowers.
      const t = life.time * 0.9 + bf.phase;
      target = add(p.mid, [Math.sin(t * 1.3) * p.r * 1.1, -p.h * 0.45 + Math.sin(t * 2.1) * p.r * 0.5, Math.cos(t * 0.9) * p.r * 0.6]);
      if (unsafe) { bf.mode = 'flee'; bf.t = 0; }
    } else {
      // Fleeing up and away, and drifting about up there until the flowers are back.
      target = add(p.mid, [Math.sin(bf.phase) * R * 6, -R * 6 + Math.sin(life.time + bf.phase) * R, 0]);
      if (!unsafe && bf.t > 3) { bf.mode = 'dance'; bf.t = 0; }
    }
    const stiff = bf.mode === 'flee' ? 4 : 2.2;
    bf.vel = add(bf.vel, scl(sub(scl(sub(target, bf.pos), stiff), scl(bf.vel, 2 * Math.sqrt(stiff))), dt));
    // A flutter: little jinks up and down.
    bf.pos = add(bf.pos, scl(add(bf.vel, [0, Math.sin(life.time * 9 + bf.phase) * 30, 0]), dt));
    const v = len(bf.vel) > 1 ? bf.vel : [1, 0, 0] as V3;
    scene.bodies[bf.body].live = { c: bf.pos, rot: frameAlong(norm([v[0] || 0.01, clamp(v[1] / 200, -0.4, 0.4), v[2] * 0.3])) };
    const open = 0.15 + Math.abs(Math.sin(life.time * 13 + bf.phase)) * 1.2;
    bf.wings.forEach((w, s) => { scene.bodies[w].live = { c: [0, 0, 0], rot: rotX((s ? 1 : -1) * -open) }; });
  }
  void cam;
};

/** Runs the creatures for a frame of `dt` seconds. */
export const stepLife = (scene: RuinsScene, dt: number, cam: Cam, pointer: { x: number; y: number } | null, rand: () => number = Math.random) => {
  rng = rand;
  const life = scene.life;
  if (!scene.centres) return;
  if (dt <= 0) {
    if (!scene.bodies[life.phoenix.body].live) { stepPhoenix(scene, life, 0.001, cam, null); stepPlants(scene, life, 0); stepMacaws(scene, life, 0.001, cam); stepButterflies(scene, life, 0.001, cam); }
    return;
  }
  life.time += dt;
  const n = Math.ceil(dt / 0.034);
  for (let i = 0; i < n; i++) stepPhoenix(scene, life, dt / n, cam, pointer);
  stepParticles(scene, life, dt);
  stepPlants(scene, life, dt);
  stepMacaws(scene, life, dt, cam);
  stepButterflies(scene, life, dt, cam);
};

/** Brings the phoenix into the visitor's view, gliding in from the side. */
export const callPhoenix = (scene: RuinsScene, cam: Cam) => {
  const ph = scene.life.phoenix;
  if (ph.mode === 'ash' || ph.mode === 'reborn') return;
  const from = fromScreen(scene, cam, cam.viewW + 120, cam.viewH * 0.3, -0.12 * scene.focal);
  ph.pos = from; ph.mode = 'glide'; ph.t = 0;
  ph.target = viewSpot(scene, cam, from); ph.targetT = 0;
  ph.dir = norm(sub(ph.target, from));
  ph.trail = freshTrail(from, ph.dir, ph.R * 14);
};

/** Sends the phoenix circling up over the nearest altar. */
export const circleAltar = (scene: RuinsScene, cam: Cam) => {
  const ph = scene.life.phoenix;
  if (ph.mode !== 'glide') return;
  let best = -1, bestD = Infinity;
  scene.altars.forEach((a, i) => { const d = Math.abs(a.top[1] - (cam.scrollY + cam.viewH * 0.6)); if (d < bestD) { bestD = d; best = i; } });
  if (best < 0) return;
  const a = scene.altars[best].top;
  ph.mode = 'soar'; ph.t = 0; ph.thermal = best; ph.turn = 1; ph.angle = 0;
  ph.pos = [a[0] + ph.R * 4, a[1] - ph.R * 2, a[2]];
  ph.trail = freshTrail(ph.pos, ph.dir, ph.R * 14);
};

/** Sends the phoenix swooping at a plant in view. */
export const swoop = (scene: RuinsScene, cam: Cam) => {
  const ph = scene.life.phoenix;
  const cands = plantsInView(scene, cam);
  if ((ph.mode !== 'glide' && ph.mode !== 'soar') || !cands.length) return;
  ph.mode = 'glide'; ph.strafe = cands[Math.floor(Math.random() * cands.length)]; ph.targetT = 0;
};

/** A click on the phoenix sets it burning. */
export const clickAt = (scene: RuinsScene, cam: Cam, x: number, y: number) => {
  const ph = scene.life.phoenix;
  const [px, py] = toScreen(scene, cam, ph.pos);
  if (Math.hypot(px - x, py - y) < ph.R * 2.4) { scene.life.wantBurn = true; kindle(scene); return; }
  // A click on a plant sends the phoenix to set it alight.
  let best = -1, bestD = Infinity;
  scene.plants.forEach((p, i) => {
    if (scene.life.plants[i].state !== 'green' || p.kind === 'vine') return;
    const [qx, qy] = toScreen(scene, cam, p.mid);
    const d = Math.hypot(qx - x, qy - y);
    if (d < p.r * 1.2 + 10 && d < bestD) { bestD = d; best = i; }
  });
  if (best >= 0 && (ph.mode === 'glide' || ph.mode === 'soar')) { ph.mode = 'glide'; ph.strafe = best; ph.targetT = 0; }
};

