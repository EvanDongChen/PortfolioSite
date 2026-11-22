import {
  Builder, Cam, F, G, IDENTITY, SceneBase, Trail, V3, add, along, clamp, cross, ellipsoid, extendTrail, frameAlong, freshTrail, fromScreen, inView, len,
  norm, overHero, rolledUp, rotX, rotZ, scl, sphere, steer, sub, toScreen, tube, worldOf,
} from '../surfelKit';
import type { Ctx, Ledge, CanyonScene } from './canyon';
import { M } from './canyon';

/**
 * The canyon's creatures. The star is the phoenix: crimson and gold, a crest of
 * flame-tipped plumes, broad wings whose long primaries burn at their ends,
 * and a train of five flame streamers that ripple out behind it and shed
 * embers that drift up and die away. It glides between the walls, banking
 * into its turns, flapping to climb; it finds a thermal and spirals up it on
 * still wings; a moving cursor draws it over to circle it.
 *
 * Every couple of minutes (or when clicked) it burns: it hangs in the air
 * beating its wings as the flames on it rise and the canyon warms, then
 * flares white and is gone in a burst of fire, leaving ash that drifts down.
 * On the nearest nest the embers brighten, a column of flame rises from
 * them, and the phoenix grows out of it, small and then full size, and
 * flies off.
 *
 * Swifts, small and dark, flicker about the walls in a flock and scatter
 * when the phoenix comes through.
 */

const STREAMERS = 5;
const STREAMER_SEGS = 14;
const EMBERS = 26;
const ASH = 40;
const SWIFTS = 9;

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
  /** Which nest it's to be reborn from. */
  nest: number;
  size: number;
  blinkIn: number;
  blinking: number;
}

interface Ember { body: number; age: number; life: number; pos: V3; vel: V3 }

export interface Swift { body: number; wings: number[]; phase: number; off: V3 }

export interface CanyonLife {
  phoenix: Phoenix;
  embers: Ember[][];
  emberNext: number[];
  tipLast: V3[];
  ash: Ember[];
  swifts: Swift[];
  flock: { pos: V3; vel: V3; target: V3; t: number };
  lastPointer: { x: number; y: number; t: number } | null;
  time: number;
  /** How hot the phoenix is burning (0 to 1), warming the light. */
  blaze: number;
  flash: number;
  /** Set to make the phoenix burn as soon as it can. */
  wantBurn: boolean;
  rebirths: number;
}

type LifeCtx = Ctx & { ledges: Ledge[]; nests: CanyonScene['nests'] };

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

const buildSwift = (B: Builder, r: number, sp: number) => {
  const body = B.body({ kind: 'swift', name: 'swift', pos: [0, -1e6, 0], radius: r * 3 });
  ellipsoid(B, body, [r * 0.9, r * 0.32, r * 0.32], sp, d => ({ mat: M.swift, alb: 0.5 - d[1] * 0.2 + (d[1] > 0.4 && d[0] > 0.3 ? 0.3 : 0) }));
  // A forked tail.
  for (const zs of [-1, 1]) tube(B, body, [[-r * 0.7, 0, 0], [-r * 1.5, 0, zs * r * 0.35]], () => r * 0.08, sp * 0.6, () => ({ mat: M.swift, alb: 0.4 }));
  const wings: number[] = [];
  for (const side of [-1, 1]) {
    const w = B.body({ kind: 'swiftwing', name: 'swift', pos: [0, 0, 0], attach: { parent: body, offset: [r * 0.15, 0, side * r * 0.2] } });
    // Long sickle wings.
    tube(B, w, [[0, 0, 0], [-r * 0.2, 0, side * r * 1.2], [-r * 0.9, 0, side * r * 2.1]], u => r * 0.24 * (1 - u * 0.75), sp * 0.6, () => ({ mat: M.swift, alb: 0.45 }));
    wings.push(w);
  }
  return { body, wings };
};

export const populateLife = (B: Builder, ctx: LifeCtx): CanyonLife => {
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
    thermal: -1, angle: 0, turn: 1, nest: -1, size: 1, blinkIn: 2, blinking: 0,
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
  const swifts: Swift[] = [];
  for (let i = 0; i < SWIFTS; i++) {
    const sw = buildSwift(B, R * 0.38, sp);
    swifts.push({ ...sw, phase: rand() * 6, off: [(rand() - 0.5) * R * 6, (rand() - 0.5) * R * 3, (rand() - 0.5) * R * 2] });
  }
  const flockAt = ctx.at(0.12, viewH * 1.1, -0.15 * f);
  return {
    phoenix, embers, emberNext: new Array(STREAMERS).fill(0), tipLast: new Array(STREAMERS).fill(null).map(() => [...start] as V3), ash, swifts,
    flock: { pos: flockAt, vel: [0, 0, 0], target: flockAt, t: 0 },
    lastPointer: null, time: 0, blaze: 0, flash: 0, wantBurn: false, rebirths: 0,
  };
};

// -------------------------------------------------------------- behaviour ---

let rng = Math.random;
const UP: V3 = [0, -1, 0];

/** A spot in the visitor's view, in the open canyon between the walls and clear of the hero. */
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

/** The nest nearest the middle of the view that's in it, or -1. */
const nestInView = (scene: CanyonScene, cam: Cam) => {
  let best = -1, bestD = Infinity;
  scene.nests.forEach((n, i) => {
    const p = worldOf(scene, n.body, [0, 0, 0]);
    if (!inView(scene, cam, p, -30)) return;
    const [x, y] = toScreen(scene, cam, p);
    if (overHero(cam, x, y)) return;
    const d = Math.abs(y - cam.viewH / 2);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
};

/** Starts the burning: it slows, hangs flapping, and the fire on it rises. */
export const kindle = (scene: CanyonScene) => {
  const ph = scene.life.phoenix;
  if (ph.mode === 'kindle' || ph.mode === 'ash' || ph.mode === 'reborn') return;
  ph.mode = 'kindle'; ph.t = 0;
  scene.life.wantBurn = false;
};

const burstAsh = (life: CanyonLife, at: V3) => {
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

const stepPhoenix = (scene: CanyonScene, life: CanyonLife, dt: number, cam: Cam, pointer: { x: number; y: number } | null) => {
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
    } else if (ph.targetT > 7 || len(sub(ph.target, ph.pos)) < R * 3 || !inView(scene, cam, ph.target, -20)) {
      // Next: a thermal in view if there is one, now and then; else somewhere else in the canyon.
      const th = scene.thermals.map((t, i) => ({ t, i })).filter(({ t }) => inView(scene, cam, [t.x, t.y, t.z], -60) && !overHero(cam, ...toScreen(scene, cam, [t.x, t.y, t.z])));
      if (th.length && rng() < 0.55) {
        const pick = th[Math.floor(rng() * th.length)];
        ph.mode = 'soar'; ph.t = 0; ph.thermal = pick.i;
        ph.angle = Math.atan2(ph.pos[2] - pick.t.z, ph.pos[0] - pick.t.x);
        ph.turn = rng() < 0.5 ? 1 : -1;
      } else {
        ph.target = viewSpot(scene, cam, ph.pos);
        ph.targetT = 0;
      }
    }
    goal = norm(sub(ph.target, ph.pos));
    // Flaps to climb, glides to descend.
    const climb = -goal[1];
    flapRate = climb > 0.15 ? 6.5 : 2.5;
    flapAmp = climb > 0.15 ? 0.85 : Math.max(0, Math.sin(life.time * 0.7)) > 0.6 ? 0.55 : 0.08;
    speedWant = clamp(len(sub(ph.target, ph.pos)) * 0.9, 120 * R / 30, 260 * R / 30);
  } else if (ph.mode === 'soar') {
    // Round and up the thermal on still wings, banked hard into the turn.
    const th = scene.thermals[ph.thermal];
    ph.angle += ph.turn * dt * 0.95;
    const r = R * 4.2;
    const centre: V3 = [th.x, th.y - ph.t * 34, th.z];
    const next: V3 = [centre[0] + Math.cos(ph.angle + ph.turn * 0.5) * r, Math.min(centre[1], ph.pos[1]), centre[2] + Math.sin(ph.angle + ph.turn * 0.5) * r * 0.9];
    goal = norm(sub(next, ph.pos));
    flapRate = 2; flapAmp = 0.03; hold = 0.35;
    speedWant = 150 * R / 30;
    const [, sy] = toScreen(scene, cam, ph.pos);
    if (ph.t > 11 || sy < cam.viewH * 0.12 || cursor) { ph.mode = 'glide'; ph.targetT = 99; }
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
      // Reborn from the nearest nest in view, or else from its own ash, in the air.
      ph.nest = nestInView(scene, cam);
    }
  } else if (ph.mode === 'ash') {
    // Gone: only ash drifting down, and the nest's embers brightening.
    speedWant = 0;
    life.blaze = Math.max(0, 1 - ph.t * 1.5);
    if (ph.t > 3.2) {
      ph.mode = 'reborn'; ph.t = 0;
      if (ph.nest >= 0) {
        const n = scene.nests[ph.nest];
        ph.target = worldOf(scene, n.body, [0, -R * 0.4, 0]);
        ph.dir = norm([scene.ledges[n.ledge].out, -0.5, 0.1]);
      } else {
        ph.target = add(ph.pos, [0, R * 2, 0]);
      }
      ph.pos = [...ph.target] as V3;
      ph.trail = freshTrail(ph.pos, ph.dir, R * 2);
    }
  } else {
    // Rising from the nest out of a column of flame, growing as it goes.
    const u = Math.min(1, ph.t / 2.8);
    const base = ph.nest >= 0 ? worldOf(scene, scene.nests[ph.nest].body, [0, -R * 0.4, 0]) : ph.target;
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
};

const rotateBy = (m: number[], v: V3): V3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];

const stepParticles = (scene: CanyonScene, life: CanyonLife, dt: number) => {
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
  // The nests' embers: banked low, brightening while one waits for the phoenix.
  const ph = life.phoenix;
  scene.nests.forEach((n, i) => {
    const waiting = i === ph.nest && (ph.mode === 'ash' || ph.mode === 'reborn');
    const glow = waiting ? (ph.mode === 'ash' ? Math.min(1, ph.t / 2) : 1) : 0.25 + Math.sin(life.time * 1.7 + i) * 0.08;
    scene.bodies[n.body].params = [0, 0, glow, 0];
  });
};

const stepSwifts = (scene: CanyonScene, life: CanyonLife, dt: number, cam: Cam) => {
  const fl = life.flock;
  const ph = life.phoenix;
  const R = ph.R;
  fl.t += dt;
  const scared = len(sub(ph.pos, fl.pos)) < R * 7 && ph.mode !== 'ash';
  if (fl.t > 5 || len(sub(fl.target, fl.pos)) < R * 2 || scared || !inView(scene, cam, fl.target, 0)) {
    fl.target = viewSpot(scene, cam, fl.pos);
    if (scared) {
      // Away from the phoenix, the far side of the view.
      const away = norm(sub(fl.pos, ph.pos));
      fl.target = add(fl.pos, scl(away, R * 12));
      fl.vel = add(fl.vel, scl(away, R * 8));
    }
    fl.t = 0;
  }
  const d = sub(fl.target, fl.pos);
  fl.vel = add(fl.vel, scl(sub(scl(d, 1.2), scl(fl.vel, 1.6)), dt));
  fl.pos = add(fl.pos, scl(fl.vel, dt));
  for (let i = 0; i < life.swifts.length; i++) {
    const sw = life.swifts[i];
    const t = life.time * (1.6 + (i % 3) * 0.3) + sw.phase;
    // Each swirls round the flock's centre on its own loop, darting.
    const p = add(fl.pos, [sw.off[0] + Math.cos(t) * R * 2, sw.off[1] + Math.sin(t * 1.7) * R * 1.2, sw.off[2] + Math.sin(t) * R]);
    const v: V3 = [-Math.sin(t) * 2 + fl.vel[0] / R, Math.cos(t * 1.7) * 2 + fl.vel[1] / R, Math.cos(t) + fl.vel[2] / R];
    scene.bodies[sw.body].live = { c: p, rot: frameAlong(norm(len(v) > 1e-3 ? v : [1, 0, 0])) };
    const flick = Math.sin(life.time * 22 + sw.phase) * 0.7;
    sw.wings.forEach((w, s) => { scene.bodies[w].live = { c: [0, 0, 0], rot: rotX((s ? 1 : -1) * flick) }; });
  }
};

/** Runs the creatures for a frame of `dt` seconds. */
export const stepLife = (scene: CanyonScene, dt: number, cam: Cam, pointer: { x: number; y: number } | null, rand: () => number = Math.random) => {
  rng = rand;
  const life = scene.life;
  if (!scene.centres) return;
  if (dt <= 0) {
    if (!scene.bodies[life.phoenix.body].live) { stepPhoenix(scene, life, 0.001, cam, null); stepSwifts(scene, life, 0.001, cam); }
    return;
  }
  life.time += dt;
  const n = Math.ceil(dt / 0.034);
  for (let i = 0; i < n; i++) stepPhoenix(scene, life, dt / n, cam, pointer);
  stepParticles(scene, life, dt);
  stepSwifts(scene, life, dt, cam);
};

/** Brings the phoenix into the visitor's view, gliding in from the side. */
export const callPhoenix = (scene: CanyonScene, cam: Cam) => {
  const ph = scene.life.phoenix;
  if (ph.mode === 'ash' || ph.mode === 'reborn') return;
  const from = fromScreen(scene, cam, cam.viewW + 120, cam.viewH * 0.3, -0.12 * scene.focal);
  ph.pos = from; ph.mode = 'glide'; ph.t = 0;
  ph.target = viewSpot(scene, cam, from); ph.targetT = 0;
  ph.dir = norm(sub(ph.target, from));
  ph.trail = freshTrail(from, ph.dir, ph.R * 14);
};

/** Sends the phoenix up the nearest thermal in view. */
export const rideThermal = (scene: CanyonScene, cam: Cam) => {
  const ph = scene.life.phoenix;
  if (ph.mode !== 'glide') return;
  let best = -1, bestD = Infinity;
  scene.thermals.forEach((t, i) => { const d = Math.abs(t.y - (cam.scrollY + cam.viewH * 0.7)); if (d < bestD) { bestD = d; best = i; } });
  if (best < 0) return;
  const th = scene.thermals[best];
  ph.mode = 'soar'; ph.t = 0; ph.thermal = best; ph.turn = 1;
  ph.angle = Math.atan2(ph.pos[2] - th.z, ph.pos[0] - th.x);
  ph.pos = [th.x + Math.cos(ph.angle) * ph.R * 4, th.y, th.z + Math.sin(ph.angle) * ph.R * 4];
  ph.trail = freshTrail(ph.pos, ph.dir, ph.R * 14);
};

/** A click on the phoenix sets it burning. */
export const clickAt = (scene: CanyonScene, cam: Cam, x: number, y: number) => {
  const ph = scene.life.phoenix;
  const [px, py] = toScreen(scene, cam, ph.pos);
  if (Math.hypot(px - x, py - y) < ph.R * 2.4) { scene.life.wantBurn = true; kindle(scene); }
};

