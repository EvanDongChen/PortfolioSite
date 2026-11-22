import {
  Builder, Cam, F, G, IDENTITY, SceneBase, Trail, V3, add, along, clamp, cross, dot, ellipsoid, extendTrail, frameAlong, freshTrail, fromScreen, inView, len, lerp3,
  mul3, norm, overHero, rotY, rotZ, scl, sphere, steer, sub, toScreen, tube, worldOf,
} from '../surfelKit';
import type { Ctx, Island, TundraScene } from './tundra';
import { M } from './tundra';

/**
 * The tundra's creatures. The star is a nine-tailed spirit fox, white with
 * violet socks and ear tips, running across the night sky after a falling
 * star. Its tails stream out behind in a fan, each tipped with a different
 * colour of aurora, and as they sweep they leave curtains of aurora hanging
 * in the sky that linger for a few seconds and fade, so the fox draws its
 * path across the page. Its paws leave sparks where they strike the air.
 *
 * The star wanders the view (and follows a moving cursor); when the fox
 * catches it in the air it darts away and the fox somersaults. Now and then
 * it sinks onto an island's snow, and the fox mouses for it the way real
 * foxes do: a high arcing leap and a headfirst dive into the snow, a burst
 * of powder, tails and kicking hind legs sticking out, then up it springs
 * with the star in its jaws and tosses it back into the sky.
 *
 * Mountain hares sit on the islands and bolt when the fox comes down near
 * them; snowy owls on the pine tops turn their heads to watch it go by.
 */

const TAILS = 9;
const TAIL_SEGS = 12;
/** Motes of aurora each tail can leave hanging in the sky at once. */
const MOTES = 34;
const PAWS = 16;
const POWDER = 28;

/** Each tail's tip, and the aurora it leaves: green, teal, violet and pink round the fan. */
const TIP_MATS = () => [M.aurora, M.teal, M.violet, M.pink, M.aurora, M.pink, M.violet, M.teal, M.aurora];
const TIP_GLOW: V3[] = [[0.12, 0.62, 0.38], [0.08, 0.45, 0.6], [0.36, 0.2, 0.68], [0.6, 0.2, 0.45], [0.12, 0.62, 0.38], [0.6, 0.2, 0.45], [0.36, 0.2, 0.68], [0.08, 0.45, 0.6], [0.12, 0.62, 0.38]];

export interface Fox {
  R: number;
  torso: number;
  head: number;
  legs: { body: number; front: boolean; side: number }[];
  tails: { segs: number[]; tip: number }[];
  pos: V3;
  dir: V3;
  speed: number;
  /** The path of the tails' root. */
  trail: Trail;
  /** Gallop phase. */
  gait: number;
  /** A somersault in progress, 0 to 1 (1: none). */
  flip: number;
  mode: 'run' | 'leap' | 'buried' | 'emerge';
  t: number;
  /** A leap or spring's start and end. */
  from: V3;
  to: V3;
  blinkIn: number;
  blinking: number;
  /** Which island it has dived into. */
  island: number;
  /** Roaming spot when the star is out of reach. */
  roam: V3;
  roamT: number;
}

export interface Star {
  body: number;
  pos: V3;
  vel: V3;
  target: V3;
  mode: 'wander' | 'cursor' | 'dart' | 'fall' | 'landed' | 'held';
  t: number;
  dur: number;
  /** Where it's falling or has landed: which island, and the spot in its frame. */
  island: number;
  spot: V3;
  /** Seconds until it next sinks onto an island. */
  nextFall: number;
}

interface Mote { body: number; age: number; drift: V3 }
interface Spark { body: number; age: number; vel: V3; life: number; pos: V3 }

export interface Hare {
  body: number;
  island: number;
  /** Where it sits on the island's top, in the island's frame, and which way it faces. */
  at: V3;
  yaw: number;
  hop: { from: V3; to: V3; t: number; dur: number } | null;
  wait: number;
  r: number;
}

export interface Owl { body: number; head: number; island: number; at: V3; yaw: number; look: number; blinkIn: number; blinking: number }

export interface TundraLife {
  fox: Fox;
  star: Star;
  /** Per tail, its pool of aurora motes (oldest recycled first), and how far its tip has gone since it last left one. */
  motes: Mote[][];
  moteNext: number[];
  tipLast: V3[];
  paws: Spark[];
  pawNext: number;
  powder: Spark[];
  hares: Hare[];
  owls: Owl[];
  lastPointer: { x: number; y: number; t: number } | null;
  time: number;
  /** Extra glow while the fox's aurora is thick. */
  glowBoost: number;
  /** Catches so far (for the census). */
  catches: number;
}

// ---------------------------------------------------------------- building ---

const buildTorso = (B: Builder, R: number, sp: number) => {
  const torso = B.body({ kind: 'fox', name: 'fox', pos: [0, -1e6, 0], radius: R * 3 });
  // The body: white, a violet blaze along the spine.
  ellipsoid(B, torso, [R * 1.75, R * 0.82, R * 0.78], sp, d => {
    const spine = d[1] < -0.72 && d[0] < 0.55;
    return spine ? { mat: M.violet, alb: 0.7 } : { mat: M.fur, alb: 0.62 - d[1] * 0.12 };
  });
  // The chest ruff, full and pale.
  ellipsoid(B, torso, [R * 0.75, R * 0.85, R * 0.72], sp, d => ({ mat: M.fur, alb: 0.75 - d[1] * 0.1 }), [R * 1.3, R * 0.05, 0]);
  // Haunches.
  for (const zs of [-1, 1]) ellipsoid(B, torso, [R * 0.75, R * 0.7, R * 0.3], sp, d => ({ mat: M.fur, alb: 0.6 - d[1] * 0.15 }), [-R * 1.05, R * 0.15, zs * R * 0.55]);
  return torso;
};

const buildHead = (B: Builder, R: number, sp: number, torso: number) => {
  const head = B.body({ kind: 'fox', name: 'fox', pos: [0, 0, 0], attach: { parent: torso, offset: [R * 1.85, -R * 0.9, 0] }, params: [0, 0, 0, 0] });
  sphere(B, head, R * 0.78, sp, d => ({ mat: M.fur, alb: 0.62 - d[1] * 0.15 }));
  // Cheek ruffs sweeping back.
  for (const zs of [-1, 1]) ellipsoid(B, head, [R * 0.55, R * 0.42, R * 0.3], sp, d => ({ mat: M.fur, alb: 0.75 - d[1] * 0.1 }), [-R * 0.25, R * 0.3, zs * R * 0.6]);
  // A long, fine snout and a dark nose.
  ellipsoid(B, head, [R * 0.82, R * 0.34, R * 0.38], sp, d => ({ mat: M.fur, alb: 0.7 - d[1] * 0.15 }), [R * 0.85, R * 0.22, 0]);
  sphere(B, head, R * 0.15, sp, () => ({ mat: M.ink, alb: 0.6 }), [R * 1.62, R * 0.12, 0]);
  // Tall ears, violet-tipped.
  for (const zs of [-1, 1]) {
    tube(B, head, [[-R * 0.05, -R * 0.55, zs * R * 0.42], [-R * 0.3, -R * 1.65, zs * R * 0.58]], u => R * 0.34 * (1 - u * 0.9), sp, (u, n) => (u > 0.55 ? { mat: M.violet, alb: 0.6 } : { mat: M.fur, alb: 0.6 - n[1] * 0.2 }));
  }
  // Almond eyes in gold, with the kitsune's violet marks above them.
  for (const zs of [-1, 1]) {
    ellipsoid(B, head, [R * 0.2, R * 0.1, R * 0.08], sp * 0.6, () => ({ mat: M.gold, alb: 0.8, flags: F.eye }), [R * 0.52, -R * 0.2, zs * R * 0.6]);
    ellipsoid(B, head, [R * 0.06, R * 0.08, R * 0.05], sp * 0.6, () => ({ mat: M.ink, alb: 0.4, flags: F.eye }), [R * 0.6, -R * 0.2, zs * R * 0.66]);
    ellipsoid(B, head, [R * 0.28, R * 0.06, R * 0.05], sp * 0.6, () => ({ mat: M.violet, alb: 0.75 }), [R * 0.35, -R * 0.42, zs * R * 0.6]);
  }
  return head;
};

const buildLeg = (B: Builder, R: number, sp: number, torso: number, front: boolean, side: number) => {
  const offset: V3 = front ? [R * 1.15, R * 0.45, side * R * 0.45] : [-R * 1.15, R * 0.45, side * R * 0.5];
  const body = B.body({ kind: 'leg', name: 'fox', pos: [0, 0, 0], attach: { parent: torso, offset } });
  const thick = front ? R * 0.24 : R * 0.34;
  tube(B, body, [[0, 0, 0], [0, R * 0.7, 0], [front ? 0 : -R * 0.12, R * 1.45, 0]], u => thick * (1 - u * 0.4), sp, u => (u > 0.68 ? { mat: M.violet, alb: 0.5 } : { mat: M.fur, alb: 0.55 }));
  ellipsoid(B, body, [R * 0.26, R * 0.13, R * 0.2], sp, () => ({ mat: M.violet, alb: 0.6 }), [R * 0.08, R * 1.5, 0]);
  return body;
};

/** How thick a tail is along its length: slim at the root, full in the middle, tapering to the tip. */
const tailGirth = (u: number) => (u < 0.45 ? 0.38 + u * 0.75 : 0.72 - (u - 0.45) * 0.85);

const buildTails = (B: Builder, R: number, sp: number) => {
  const tips = TIP_MATS();
  const tails: Fox['tails'] = [];
  for (let k = 0; k < TAILS; k++) {
    const segs: number[] = [];
    for (let i = 0; i < TAIL_SEGS; i++) {
      const u = i / (TAIL_SEGS - 1);
      const r = R * tailGirth(u) * 0.62;
      const body = B.body({ kind: 'tail', name: 'fox', pos: [0, -1e6, 0], radius: r * 2 });
      ellipsoid(B, body, [R * 0.6, r, r], sp, d => {
        // White at the root, through violet, to the tail's own aurora at the tip.
        const w = u + d[0] * 0.04;
        const mat = w > 0.76 ? tips[k] : w > 0.34 ? M.violet : M.fur;
        const streak = Math.sin(d[2] * 9 + d[0] * 5 + i) > 0.6 ? 0.12 : 0;
        return { mat, alb: 0.6 - d[1] * 0.15 + streak + (mat === tips[k] ? 0.15 : 0) };
      });
      if (u > 0.9) B.glowAt([0, 0, 0], r * 2, scl(TIP_GLOW[k], 0.3), body, G.flicker, Math.random());
      segs.push(body);
    }
    tails.push({ segs, tip: segs[segs.length - 1] });
  }
  return tails;
};

/** A mote of aurora: a little hanging curtain of light, its colour the tail's, rising to violet. */
const buildMote = (B: Builder, R: number, col: V3) => {
  const body = B.body({ kind: 'mote', name: 'aurora', pos: [0, -1e6, 0], params: [0, 0, 0, 0] });
  for (let r = 0; r < 4; r++) {
    const v = r / 3;
    const c: V3 = [col[0] * (1 - v) + 0.3 * v, col[1] * (1 - v) + 0.14 * v, col[2] * (1 - v) + 0.55 * v];
    B.glowAt([0, -v * R * 2.2, 0], R * (0.8 - v * 0.2), scl(c, (1 - v * 0.6) * 0.3), body, G.gate | G.flicker, Math.random());
  }
  return body;
};

const buildStar = (B: Builder, R: number, sp: number) => {
  const body = B.body({ kind: 'star', name: 'star', pos: [0, -1e6, 0], radius: R * 3 });
  sphere(B, body, R * 0.42, sp * 0.7, d => ({ mat: M.star, alb: 0.85 + d[2] * 0.15, flags: F.emissive }));
  // Its points, a four-pointed twinkle.
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    tube(B, body, [[x * R * 0.3, y * R * 0.3, 0], [x * R * 0.95, y * R * 0.95, 0]], u => R * 0.14 * (1 - u * 0.85), sp * 0.6, () => ({ mat: M.star, alb: 0.9 }));
  }
  B.glowAt([0, 0, 0], R * 1.7, [1, 0.92, 0.65], body, 0, 0.1);
  B.glowAt([0, 0, 0], R * 3.6, [0.35, 0.4, 0.75], body, G.flicker, 0.5);
  // Sparkles streaming off behind it.
  for (let i = 0; i < 7; i++) B.glowAt([0, (Math.random() - 0.5) * R * 0.5, (Math.random() - 0.5) * R * 0.5], R * 0.45, [0.9, 0.85, 0.6], body, G.stream, Math.random(), -R * 5);
  return body;
};

const buildHare = (B: Builder, r: number, sp: number) => {
  const body = B.body({ kind: 'hare', name: 'hare', pos: [0, -1e6, 0], radius: r * 2, params: [0, 0, 0, 0] });
  ellipsoid(B, body, [r * 0.62, r * 0.5, r * 0.45], sp, d => ({ mat: M.fur, alb: 0.6 - d[1] * 0.15 }), [0, -r * 0.5, 0]);
  sphere(B, body, r * 0.34, sp, d => ({ mat: M.fur, alb: 0.66 - d[1] * 0.12 }), [r * 0.52, -r * 0.92, 0]);
  for (const zs of [-1, 1]) {
    tube(B, body, [[r * 0.45, -r * 1.15, zs * r * 0.14], [r * 0.25, -r * 1.95, zs * r * 0.24]], u => r * 0.11 * (1 - u * 0.4), sp * 0.7, u => (u > 0.8 ? { mat: M.ink, alb: 0.5 } : { mat: M.fur, alb: 0.6 }));
    sphere(B, body, r * 0.07, sp * 0.5, () => ({ mat: M.ink, alb: 0.4, flags: F.eye }), [r * 0.7, -r * 1.0, zs * r * 0.24]);
  }
  sphere(B, body, r * 0.16, sp * 0.7, () => ({ mat: M.fur, alb: 0.85 }), [-r * 0.6, -r * 0.6, 0]);
  return body;
};

/** A snowy owl: a round white body flecked with grey, and a head that turns, with gold eyes. */
const buildOwl = (B: Builder, r: number, sp: number) => {
  const body = B.body({ kind: 'owl', name: 'owl', pos: [0, -1e6, 0], radius: r * 2 });
  ellipsoid(B, body, [r * 0.5, r * 0.72, r * 0.48], sp, d => {
    const fleck = Math.sin(d[1] * 14) * Math.sin(d[0] * 11 + d[2] * 7) > 0.55 && d[1] > -0.3;
    return { mat: M.owl, alb: fleck ? 0.35 : 0.65 - d[1] * 0.1 };
  }, [0, -r * 0.72, 0]);
  const head = B.body({ kind: 'owl', name: 'owl', pos: [0, 0, 0], attach: { parent: body, offset: [0, -r * 1.55, 0] }, params: [0, 0, 0, 0] });
  sphere(B, head, r * 0.42, sp, d => ({ mat: M.owl, alb: 0.75 - d[1] * 0.1 }));
  for (const zs of [-1, 1]) {
    sphere(B, head, r * 0.13, sp * 0.5, () => ({ mat: M.gold, alb: 0.85, flags: F.eye }), [r * 0.36, -r * 0.03, zs * r * 0.17]);
    sphere(B, head, r * 0.06, sp * 0.4, () => ({ mat: M.ink, alb: 0.4, flags: F.eye }), [r * 0.45, -r * 0.03, zs * r * 0.18]);
  }
  sphere(B, head, r * 0.06, sp * 0.4, () => ({ mat: M.ink, alb: 0.6 }), [r * 0.42, r * 0.1, 0]);
  return { body, head };
};

export const populateLife = (B: Builder, ctx: Ctx): TundraLife => {
  const { rand, s, f, viewH } = ctx;
  const R = 32 * s;
  const sp = ctx.sp(0) * 0.75;
  const z = -0.1 * f;
  const torso = buildTorso(B, R, sp);
  const head = buildHead(B, R, sp, torso);
  const legs: Fox['legs'] = [];
  for (const front of [true, false]) for (const side of [-1, 1]) legs.push({ body: buildLeg(B, R, sp, torso, front, side), front, side });
  const tails = buildTails(B, R, sp * 1.1);
  // In the opening view it's already mid-run, across the top right, tails streaming in from the edge.
  const start = ctx.at(0.78, viewH * 0.22, z);
  const dir = norm([-0.9, 0.25, 0]);
  const fox: Fox = {
    R, torso, head, legs, tails, pos: start, dir, speed: 220 * s,
    trail: freshTrail(start, dir, R * 16), gait: 0, flip: 1, mode: 'run', t: 0, from: start, to: start,
    blinkIn: 2, blinking: 0, island: -1, roam: start, roamT: 99,
  };
  const starPos = ctx.at(0.72, viewH * 0.4, z);
  const star: Star = { body: buildStar(B, R, sp), pos: starPos, vel: [0, 0, 0], target: starPos, mode: 'wander', t: 0, dur: 3, island: -1, spot: [0, 0, 0], nextFall: 14 + rand() * 8 };

  const motes: Mote[][] = [];
  for (let k = 0; k < TAILS; k++) {
    const pool: Mote[] = [];
    for (let i = 0; i < MOTES; i++) pool.push({ body: buildMote(B, R, TIP_GLOW[k]), age: 99, drift: [0, 0, 0] });
    motes.push(pool);
  }
  const paws: Spark[] = [];
  for (let i = 0; i < PAWS; i++) {
    const body = B.body({ kind: 'paw', name: 'spark', pos: [0, -1e6, 0], params: [0, 0, 0, 0] });
    B.glowAt([0, 0, 0], R * 0.55, [0.3, 0.6, 0.75], body, G.gate, rand());
    B.glowAt([0, 0, 0], R * 0.25, [0.8, 0.95, 1], body, G.gate, rand());
    paws.push({ body, age: 99, vel: [0, 0, 0], life: 1, pos: [0, 0, 0] });
  }
  const powder: Spark[] = [];
  for (let i = 0; i < POWDER; i++) {
    const body = B.body({ kind: 'powder', name: 'snow', pos: [0, -1e6, 0], params: [0, 0, 0, 0], scale: [1, 1, 1] });
    sphere(B, body, R * (0.16 + rand() * 0.14), sp, d => ({ mat: M.snow, alb: 0.75 - d[1] * 0.15 }));
    B.glowAt([0, 0, 0], R * 0.55, [0.45, 0.5, 0.65], body, G.gate, rand());
    powder.push({ body, age: 99, vel: [0, 0, 0], life: 1, pos: [0, 0, 0] });
  }

  // Hares on the near islands' open snow, and an owl on a pine top here and there.
  const hares: Hare[] = [];
  const owls: Owl[] = [];
  ctx.islands.forEach((isl, i) => {
    if (isl.far) return;
    const n = Math.min(isl.spots.length, 1 + Math.floor(rand() * 2));
    for (let h = 0; h < n; h++) {
      const r = R * 0.62 * Math.max(0.8, ctx.k(isl.z) * 0.9);
      hares.push({ body: buildHare(B, r, sp), island: i, at: [...isl.spots[h]] as V3, yaw: rand() * Math.PI * 2, hop: null, wait: 1 + rand() * 4, r });
    }
    if (isl.treetops.length && i % 2 === 0) {
      const top = isl.treetops[Math.floor(rand() * isl.treetops.length)];
      const r = R * 0.6;
      const o = buildOwl(B, r, sp);
      owls.push({ ...o, island: i, at: [top[0], top[1] + r * 0.2, top[2]], yaw: 0, look: 0, blinkIn: 2 + rand() * 3, blinking: 0 });
    }
  });

  return {
    fox, star, motes, moteNext: new Array(TAILS).fill(0), tipLast: new Array(TAILS).fill(null).map(() => [...start] as V3),
    paws, pawNext: 0, powder, hares, owls, lastPointer: null, time: 0, glowBoost: 0, catches: 0,
  };
};

// -------------------------------------------------------------- behaviour ---

let rng = Math.random;

/** A spot in the visitor's view: in the gutters or the open sky, at a depth among the islands, clear of the hero. */
const viewSpot = (scene: SceneBase, cam: Cam, from?: V3): V3 => {
  const f = scene.focal;
  const start = from ? toScreen(scene, cam, from) : null;
  let spot: V3 = [0, 0, 0];
  for (let i = 0; i < 16; i++) {
    const z = -(0.02 + rng() * 0.3) * f;
    const side = rng();
    const sx = side < 0.4 ? 0.06 + rng() * 0.16 : side < 0.8 ? 0.78 + rng() * 0.16 : 0.25 + rng() * 0.5;
    const sy = (0.15 + rng() * 0.65) * cam.viewH;
    spot = fromScreen(scene, cam, sx * cam.viewW, sy, z);
    let clear = !overHero(cam, sx * cam.viewW, sy);
    if (clear && start) for (let k = 1; k < 6 && clear; k++) clear = !overHero(cam, start[0] + (sx * cam.viewW - start[0]) * k / 6, start[1] + (sy - start[1]) * k / 6);
    if (clear) break;
  }
  return spot;
};

/** Near islands in view with open snow, for the star to land on. */
const islandsInView = (scene: TundraScene, cam: Cam) =>
  scene.islands.map((isl, i) => ({ isl, i })).filter(({ isl }) => !isl.far && isl.spots.length > 0 && inView(scene, cam, worldOf(scene, isl.body, [0, 0, 0]), -isl.R * 0.4) && !overHero(cam, ...toScreen(scene, cam, worldOf(scene, isl.body, [0, 0, 0]))));

const UP: V3 = [0, -1, 0];

const stepStar = (scene: TundraScene, life: TundraLife, dt: number, cam: Cam, pointer: { x: number; y: number } | null) => {
  const { star, fox } = life;
  const f = scene.focal;
  const R = fox.R;
  star.t += dt;
  if (star.mode === 'held') {
    star.pos = worldOf(scene, fox.head, [R * 1.45, R * 0.42, 0]);
    star.vel = [0, 0, 0];
    scene.bodies[star.body].live = { c: star.pos, rot: rotZ(life.time * 2) };
    return;
  }
  if (star.mode === 'landed') {
    star.pos = worldOf(scene, scene.islands[star.island].body, star.spot);
    scene.bodies[star.body].live = { c: [star.pos[0], star.pos[1] + Math.sin(life.time * 3) * R * 0.08, star.pos[2]], rot: rotZ(life.time * 0.6) };
    // Should the island leave the view before the fox gets there, the star lifts off again.
    if (!inView(scene, cam, star.pos, 40)) { star.mode = 'wander'; star.t = 0; star.dur = 1; }
    return;
  }
  // A moving cursor calls the star over; it lingers there a while after the cursor stops.
  if (pointer && (!life.lastPointer || Math.hypot(pointer.x - life.lastPointer.x, pointer.y - life.lastPointer.y) > 3)) life.lastPointer = { x: pointer.x, y: pointer.y, t: life.time };
  const recent = life.lastPointer && pointer && life.time - life.lastPointer.t < 4 && !overHero(cam, pointer.x, pointer.y);
  if (recent && star.mode !== 'dart' && star.mode !== 'fall') {
    star.mode = 'cursor';
    star.target = fromScreen(scene, cam, pointer!.x, pointer!.y, -0.1 * f);
  } else if (star.mode === 'cursor') {
    star.mode = 'wander'; star.t = 0; star.dur = 3;
  }
  if (star.mode === 'fall') {
    const isl = scene.islands[star.island];
    star.target = worldOf(scene, isl.body, star.spot);
    if (len(sub(star.target, star.pos)) < R * 0.5) { star.mode = 'landed'; star.vel = [0, 0, 0]; }
  } else if (star.mode !== 'cursor' && (star.t > star.dur || !inView(scene, cam, star.target, -40))) {
    star.nextFall -= star.dur;
    const near = star.nextFall <= 0 ? islandsInView(scene, cam) : [];
    if (near.length) {
      // Down onto an island's snow, somewhere open.
      const pick = near[Math.floor(rng() * near.length)];
      star.mode = 'fall'; star.island = pick.i; star.t = 0;
      const spot = pick.isl.spots[Math.floor(rng() * pick.isl.spots.length)];
      star.spot = [spot[0], spot[1] - R * 0.5, spot[2]];
      star.nextFall = 18 + rng() * 14;
    } else {
      star.mode = 'wander'; star.t = 0; star.dur = 2.5 + rng() * 3;
      star.target = viewSpot(scene, cam, star.pos);
    }
  }
  const stiff = star.mode === 'dart' ? 4.5 : star.mode === 'cursor' ? 3 : star.mode === 'fall' ? 2.2 : 1.3;
  const damp = 2 * Math.sqrt(stiff) * (star.mode === 'fall' ? 1.3 : 1);
  const d = sub(star.target, star.pos);
  star.vel = add(star.vel, scl(sub(scl(d, stiff), scl(star.vel, damp)), dt));
  star.pos = add(star.pos, scl(star.vel, dt));
  star.pos[2] = clamp(star.pos[2], -0.6 * f, 0.15 * f);
  // Its sparkles stream away behind it.
  const v = len(star.vel) > 5 ? norm(star.vel) : [1, 0, 0] as V3;
  scene.bodies[star.body].live = { c: [...star.pos] as V3, rot: frameAlong(v) };
};

/** Caught in the air: the star darts off across the view and the fox somersaults for joy. */
const catchInAir = (scene: TundraScene, life: TundraLife, cam: Cam) => {
  const { star, fox } = life;
  let best = viewSpot(scene, cam, star.pos);
  for (let i = 0; i < 6; i++) { const c = viewSpot(scene, cam, star.pos); if (len(sub(c, star.pos)) > len(sub(best, star.pos))) best = c; }
  star.mode = 'dart'; star.t = 0; star.dur = 2.4; star.target = best;
  if (fox.flip >= 1) fox.flip = 0;
  if (life.lastPointer) life.lastPointer.t = -99;
  life.catches++;
};

const burst = (life: TundraLife, at: V3, up: V3, power: number) => {
  const R = life.fox.R;
  for (const p of life.powder) {
    if (p.age < p.life && rng() < 0.6) continue;
    const a = rng() * Math.PI * 2;
    const out: V3 = [Math.cos(a), 0, Math.sin(a) * 0.6];
    p.vel = add(scl(out, (60 + rng() * 140) * power * R / 22), scl(up, (180 + rng() * 220) * power * R / 22));
    p.age = 0;
    p.life = 0.9 + rng() * 0.6;
    p.pos = add(at, [(rng() - 0.5) * R, 0, (rng() - 0.5) * R * 0.6]);
  }
};

const stepFox = (scene: TundraScene, life: TundraLife, dt: number, cam: Cam) => {
  const { fox, star } = life;
  const R = fox.R;
  const f = scene.focal;
  fox.t += dt;
  let speedNow = fox.speed;
  // How the body is turned: along its heading when running, along its flight in a leap.
  let face = fox.dir;
  let bodyPos = fox.pos;
  let legSwing = 0.85;
  let kick = false;

  if (fox.mode === 'run') {
    let aim: V3;
    if (star.mode === 'landed') {
      // Come in above it, then leap.
      aim = add(star.pos, scl(UP, R * 4));
      if (len(sub(fox.pos, star.pos)) < R * 10 && fox.flip >= 1) {
        fox.mode = 'leap'; fox.t = 0; fox.from = [...fox.pos] as V3; fox.island = star.island;
        fox.to = worldOf(scene, scene.islands[star.island].body, [star.spot[0], star.spot[1] + R * 1.6, star.spot[2]]);
      }
    } else if (star.mode === 'held') {
      aim = fox.roam;
    } else if (star.mode === 'dart' && star.t < 1.2) {
      aim = add(fox.pos, scl(fox.dir, R * 6));
    } else {
      aim = star.pos;
      // The star out of the view: roam the view rather than run off after it.
      if (!inView(scene, cam, star.pos, 60)) {
        fox.roamT += dt;
        if (fox.roamT > 6 || len(sub(fox.roam, fox.pos)) < R * 4) { fox.roam = viewSpot(scene, cam, fox.pos); fox.roamT = 0; }
        aim = fox.roam;
      }
    }
    let want = norm(sub(aim, fox.pos));
    const [hx, hy] = toScreen(scene, cam, add(fox.pos, scl(fox.dir, R * 5)));
    if (overHero(cam, hx, hy)) want = norm(add(want, cam.viewW < 640 ? [0, -1.6, 0] : [1.6, 0, 0]));
    // A bounding run: the heading rises and dips a little with each stride.
    const goal = norm(add(want, scl(UP, Math.sin(life.time * 1.3) * 0.25)));
    fox.dir = steer(fox.dir, goal, 2.2 * dt);
    const dist = len(sub(aim, fox.pos));
    const target = clamp(dist * 1.1, 150 * R / 22, 420 * R / 22);
    fox.speed += (target - fox.speed) * Math.min(1, dt * 1.6);
    speedNow = fox.speed;
    fox.pos = add(fox.pos, scl(fox.dir, fox.speed * dt));
    fox.pos[2] = clamp(fox.pos[2], -0.6 * f, 0.15 * f);
    // Runs level: its body only pitches a little with the heading.
    face = norm([fox.dir[0], clamp(fox.dir[1], -0.45, 0.45), fox.dir[2] * 0.6]);
    if (Math.abs(face[0]) < 0.25 && Math.abs(face[2]) < 0.3) face = norm([fox.dir[0] >= 0 ? 0.3 : -0.3, face[1], face[2]]);
    if ((star.mode === 'wander' || star.mode === 'cursor') && len(sub(add(fox.pos, scl(fox.dir, R * 2.4)), star.pos)) < R * 1.8) catchInAir(scene, life, cam);
    bodyPos = add(fox.pos, scl(UP, Math.sin(fox.gait) * R * 0.22));
  } else if (fox.mode === 'leap') {
    // The mousing leap: high and arcing, coming down nose first.
    const dur = 1.05;
    const u = Math.min(1, fox.t / dur);
    fox.to = worldOf(scene, scene.islands[fox.island].body, [star.spot[0], star.spot[1] + R * 1.6, star.spot[2]]);
    const peak = R * 5;
    const p = add(lerp3(fox.from, fox.to, u), scl(UP, Math.sin(Math.PI * u) * peak + (1 - u) * 0));
    const pn = add(lerp3(fox.from, fox.to, Math.min(1, u + 0.02)), scl(UP, Math.sin(Math.PI * Math.min(1, u + 0.02)) * peak));
    const v = sub(pn, p);
    if (len(v) > 1e-3) fox.dir = norm(v);
    fox.pos = p;
    face = fox.dir;
    bodyPos = p;
    legSwing = 0;
    speedNow = 0;
    if (u >= 1) {
      fox.mode = 'buried'; fox.t = 0;
      star.mode = 'held';
      burst(life, worldOf(scene, scene.islands[fox.island].body, [star.spot[0], star.spot[1] + R * 0.5, star.spot[2]]), UP, 1);
    }
  } else if (fox.mode === 'buried') {
    // Head down in the snow, hind legs kicking, tails waving above.
    fox.pos = fox.to = worldOf(scene, scene.islands[fox.island].body, [star.spot[0], star.spot[1] + R * 1.6, star.spot[2]]);
    face = norm(add(fox.dir, [0, 0.4, 0]));
    if (face[1] < 0.6) face = norm([face[0] * 0.5, 1, face[2] * 0.3]);
    fox.dir = face;
    bodyPos = fox.pos;
    legSwing = 0;
    kick = true;
    speedNow = 0;
    if (fox.t > 1.1) {
      fox.mode = 'emerge'; fox.t = 0; fox.from = [...fox.pos] as V3;
      const away = viewSpot(scene, cam, fox.pos);
      fox.roam = away;
      fox.to = add(fox.pos, add(scl(UP, R * 5), scl(norm([away[0] - fox.pos[0], 0, away[2] - fox.pos[2]]), R * 4)));
      burst(life, worldOf(scene, scene.islands[fox.island].body, [star.spot[0], star.spot[1] + R * 0.5, star.spot[2]]), UP, 0.6);
    }
  } else {
    // Springing out, star in its jaws, turning level as it goes.
    const dur = 0.75;
    const u = Math.min(1, fox.t / dur);
    const e = 1 - (1 - u) * (1 - u);
    fox.pos = lerp3(fox.from, fox.to, e);
    const out = norm(sub(fox.to, fox.from));
    const level = norm([out[0] || 0.3, -0.25, out[2] * 0.5]);
    fox.dir = norm(lerp3([0, -1, 0], level, e));
    face = fox.dir;
    bodyPos = fox.pos;
    legSwing = 0.4;
    speedNow = 120;
    if (u >= 1) {
      fox.mode = 'run'; fox.t = 0; fox.dir = level; fox.speed = 200 * R / 22;
      // A toss of the head, and the star is flung back into the sky.
      star.mode = 'dart'; star.t = 0; star.dur = 2.2; star.vel = scl(add(UP, level), 260);
      star.target = viewSpot(scene, cam, star.pos);
      life.catches++;
    }
  }

  // The gallop: a bound, front feet together then back feet together.
  fox.gait += dt * (2.2 + speedNow / (R * 6)) * Math.PI;
  // A somersault after a catch in the air.
  if (fox.flip < 1) fox.flip = Math.min(1, fox.flip + dt / 0.85);
  const flipA = fox.flip < 1 ? (1 - Math.cos(fox.flip * Math.PI)) * Math.PI : 0;
  const pitch = Math.sin(fox.gait + 0.6) * 0.1 * legSwing;
  const side = norm(cross(face, [0, -1, 0]));
  const sideSafe: V3 = len(side) > 1e-3 ? side : [0, 0, 1];
  const base = frameAlong(face, fox.mode === 'leap' || fox.mode === 'buried' || fox.mode === 'emerge' ? norm(add(cross(sideSafe, face), [0, 0, 0])) : [0, -1, 0]);
  const facingLeft = face[0] < 0;
  // Turn about the body's own side axis: the somersault goes forwards whichever way it faces.
  const rot = mul3(base, rotZ((flipA + pitch) * (facingLeft ? 1 : 1)));
  const { bodies } = scene;
  bodies[fox.torso].live = { c: bodyPos, rot };
  bodies[fox.head].live = { c: [0, 0, 0], rot: rotZ(fox.mode === 'run' ? Math.sin(fox.gait) * 0.08 : 0) };
  for (const leg of fox.legs) {
    let a: number;
    if (kick && !leg.front) a = Math.sin(life.time * 22 + leg.side) * 0.7 + 0.4;
    else if (fox.mode === 'leap') a = leg.front ? -1.1 : 0.9;
    else a = Math.sin(fox.gait + (leg.front ? 0 : Math.PI * 0.85) + leg.side * 0.25) * 0.9 * legSwing;
    bodies[leg.body].live = { c: [0, 0, 0], rot: rotZ(-a) };
  }

  // The tails' root, and the trail they follow.
  const root = add(bodyPos, rotateBy(rot, [-R * 1.6, -R * 0.35, 0]));
  extendTrail(fox.trail, root, 0, R * 16);
  poseTails(scene, life, rot);

  // Sparks where the front paws strike the air.
  if (fox.mode === 'run') {
    const strike = Math.sin(fox.gait) < 0 && Math.sin(fox.gait - dt * (2.2 + speedNow / (R * 6)) * Math.PI) >= 0;
    if (strike) {
      const s = life.paws[life.pawNext];
      life.pawNext = (life.pawNext + 1) % life.paws.length;
      s.age = 0; s.life = 1.1; s.vel = [0, -12, 0];
      s.pos = add(bodyPos, rotateBy(rot, [R * 1.25, R * 1.9, 0]));
    }
  }

  // Blinks.
  fox.blinkIn -= dt;
  if (fox.blinkIn <= 0) { fox.blinking = 0.15; fox.blinkIn = 2.5 + rng() * 4; }
  fox.blinking = Math.max(0, fox.blinking - dt);
  bodies[fox.head].params = [0, 0, fox.blinking > 0 || fox.mode === 'buried' ? 1 : 0, 0];
};

const rotateBy = (m: number[], v: V3): V3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];

/** Lays the nine tails out along the trail behind the fox, fanned and rippling, and leaves aurora where their tips pass. */
const poseTails = (scene: TundraScene, life: TundraLife, rot: number[]) => {
  const { fox } = life;
  const R = fox.R;
  const t = life.time;
  const gap = R * 0.78;
  // The fan's axes: the body's up and side.
  const upB: V3 = [-rot[1], -rot[4], -rot[7]];
  const sideB: V3 = [rot[2], rot[5], rot[8]];
  for (let k = 0; k < TAILS; k++) {
    const tail = fox.tails[k];
    // A peacock's fan seen from the side: from a little below straight back to nearly straight up.
    const phi = -0.35 + 1.35 * (k / (TAILS - 1));
    let prev = fox.trail[fox.trail.length - 1].p;
    for (let i = 0; i < tail.segs.length; i++) {
      const u = (i + 1) / tail.segs.length;
      // The higher a tail stands, the less of it trails back along the path.
      const P = along(fox.trail, (i + 0.7) * gap * Math.max(0.35, Math.cos(phi))).p;
      const spread = R * (0.15 + 9.5 * u) * Math.sin(Math.max(0.05, Math.abs(phi))) * Math.sign(phi || 1) * 0.6 + R * 1.2 * u;
      // Each ripples across its own line, the outer ones layered a little nearer or further.
      const wave = Math.sin(t * 3.4 - u * 5 + k * 0.8) * R * 0.7 * u;
      const depth = ((k % 2) * 2 - 1) * R * 0.45 * u + (k - (TAILS - 1) / 2) * R * 0.08;
      const fan = add(scl(upB, spread + Math.cos(phi) * wave), scl(sideB, depth + Math.sin(phi) * wave * 0.5));
      const c = add(P, fan);
      const fwd = sub(prev, c);
      scene.bodies[tail.segs[i]].live = { c, rot: frameAlong(len(fwd) > 1e-3 ? fwd : fox.dir) };
      prev = c;
    }
    // Aurora left hanging where the tip has passed.
    const tip = prev;
    const moved = len(sub(tip, life.tipLast[k]));
    if (moved > R * 0.95) {
      const m = life.motes[k][life.moteNext[k]];
      life.moteNext[k] = (life.moteNext[k] + 1) % MOTES;
      m.age = 0;
      m.drift = [(rng() - 0.5) * 8, -10 - rng() * 10, 0];
      scene.bodies[m.body].live = { c: [...tip] as V3, rot: IDENTITY };
      life.tipLast[k] = [...tip] as V3;
    } else if (moved > R * 6) life.tipLast[k] = [...tip] as V3;
  }
};

/** How long a mote of aurora hangs in the sky. */
const MOTE_LIFE = 4.2;

const stepSparks = (scene: TundraScene, life: TundraLife, dt: number) => {
  let lit = 0;
  for (const pool of life.motes) {
    for (const m of pool) {
      if (m.age >= MOTE_LIFE) continue;
      m.age += dt;
      const b = scene.bodies[m.body];
      if (b.live) b.live.c = add(b.live.c, scl(m.drift, dt));
      const u = m.age / MOTE_LIFE;
      // Up quickly, a long glow, then fading away.
      const g = Math.min(1, m.age * 6) * (1 - u) ** 1.3;
      b.params = [0, 0, u >= 1 ? 0 : g, 0];
      lit += g;
    }
  }
  life.glowBoost = Math.min(0.25, lit / 900);
  for (const s of life.paws) {
    const b = scene.bodies[s.body];
    if (s.age >= s.life) { b.params = [0, 0, 0, 0]; continue; }
    s.age += dt;
    s.pos = add(s.pos, scl(s.vel, dt));
    b.live = { c: s.pos, rot: IDENTITY };
    b.params = [0, 0, (1 - s.age / s.life) * 0.9, 0];
  }
  const R = life.fox.R;
  for (const s of life.powder) {
    const b = scene.bodies[s.body];
    if (s.age >= s.life) { b.params = [0, 0, 0, 0]; b.scale = [0, 0, 0]; continue; }
    s.age += dt;
    s.vel = add(s.vel, [0, 700 * R / 22 * dt, 0]);
    s.vel = scl(s.vel, 1 - dt * 1.2);
    const p = add(s.pos, scl(s.vel, dt));
    s.pos = p;
    const u = s.age / s.life;
    const k = Math.max(0.01, 1 - u * u);
    b.live = { c: p, rot: IDENTITY };
    b.scale = [k, k, k];
    b.params = [0, 0, (1 - u) * 0.8, 0];
  }
};

const stepHares = (scene: TundraScene, life: TundraLife, dt: number) => {
  const { fox } = life;
  for (const h of life.hares) {
    const isl = scene.islands[h.island];
    const near = len(sub(fox.pos, worldOf(scene, isl.body, h.at))) < fox.R * 8 && fox.mode !== 'run';
    if (h.hop) {
      h.hop.t += dt;
      const u = Math.min(1, h.hop.t / h.hop.dur);
      h.at = lerp3(h.hop.from, h.hop.to, u);
      h.at[1] -= Math.sin(Math.PI * u) * h.r * (h.hop.dur < 0.3 ? 1.2 : 0.8);
      if (u >= 1) { h.at = h.hop.to; h.hop = null; h.wait = near ? 0.05 : 1.5 + rng() * 5; }
    } else {
      h.wait -= dt;
      if (h.wait <= 0 || (near && h.wait > 0.2)) {
        // A hop to another patch of open snow; a bolt away from the fox, in quick bounds, when it's close.
        let to = isl.spots[Math.floor(rng() * isl.spots.length)];
        if (near) {
          const foxLocal = sub(fox.pos, worldOf(scene, isl.body, [0, 0, 0]));
          let best = -Infinity;
          for (const s of isl.spots) { const d = -(s[0] * foxLocal[0] + s[2] * foxLocal[2]); if (d > best) { best = d; to = s; } }
        }
        const step = sub(to, h.at);
        const d = Math.hypot(step[0], step[2]);
        const maxStep = near ? h.r * 2.6 : h.r * 2;
        const dest: V3 = d > maxStep ? add(h.at, scl(step, maxStep / d)) : [...to] as V3;
        dest[1] = to[1];
        if (d > h.r * 0.3) {
          h.yaw = Math.atan2(-(dest[2] - h.at[2]), dest[0] - h.at[0]);
          h.hop = { from: [...h.at] as V3, to: dest, t: 0, dur: near ? 0.24 : 0.38 };
        } else h.wait = 1 + rng() * 3;
      }
    }
    const rot = mul3(scene.rots?.[isl.body] ?? scene.bodies[isl.body].base, rotY(h.yaw));
    scene.bodies[h.body].live = { c: worldOf(scene, isl.body, h.at), rot };
    // Ears up and still when alarmed; a blink now and then otherwise.
    scene.bodies[h.body].params = [0, 0, !near && Math.sin(life.time * 0.7 + h.body) > 0.985 ? 1 : 0, 0];
  }
};

const stepOwls = (scene: TundraScene, life: TundraLife, dt: number) => {
  const { fox } = life;
  for (const o of life.owls) {
    const isl = scene.islands[o.island];
    const at = worldOf(scene, isl.body, o.at);
    const rot = scene.rots?.[isl.body] ?? scene.bodies[isl.body].base;
    // Facing the viewer, the head turning to follow the fox when it's near.
    const base = mul3(rot, rotY(-Math.PI / 2));
    scene.bodies[o.body].live = { c: at, rot: base };
    const d = sub(fox.pos, at);
    const want = len(d) < fox.R * 22 ? clamp(Math.atan2(-d[0], d[2] + 1e-3) * 0.9, -1.4, 1.4) : Math.sin(life.time * 0.3 + o.body) * 0.5;
    o.look += (want - o.look) * Math.min(1, dt * 4);
    o.blinkIn -= dt;
    if (o.blinkIn <= 0) { o.blinking = 0.25; o.blinkIn = 2 + rng() * 5; }
    o.blinking = Math.max(0, o.blinking - dt);
    scene.bodies[o.head].live = { c: [0, 0, 0], rot: rotY(o.look) };
    scene.bodies[o.head].params = [0, 0, o.blinking > 0 ? 1 : 0, 0];
  }
};

/** Runs the creatures for a frame of `dt` seconds. */
export const stepLife = (scene: TundraScene, dt: number, cam: Cam, pointer: { x: number; y: number } | null, rand: () => number = Math.random) => {
  rng = rand;
  const life = scene.life;
  if (!scene.centres) return;
  if (dt <= 0) {
    if (!scene.bodies[life.fox.torso].live) { stepFox(scene, life, 0.001, cam); stepStar(scene, life, 0.001, cam, null); stepHares(scene, life, 0.001); stepOwls(scene, life, 0.001); }
    return;
  }
  life.time += dt;
  const n = Math.ceil(dt / 0.034);
  for (let i = 0; i < n; i++) {
    stepStar(scene, life, dt / n, cam, pointer);
    stepFox(scene, life, dt / n, cam);
  }
  stepSparks(scene, life, dt);
  stepHares(scene, life, dt);
  stepOwls(scene, life, dt);
};

/** Brings the fox and its star into the visitor's view at once, the fox running in from the side. */
export const callFox = (scene: TundraScene, cam: Cam) => {
  const { fox, star } = scene.life;
  const spot = viewSpot(scene, cam);
  star.pos = spot; star.target = spot; star.vel = [0, 0, 0]; star.mode = 'wander'; star.t = 0;
  const from = fromScreen(scene, cam, cam.viewW + 150, cam.viewH * 0.35, spot[2]);
  fox.pos = from; fox.mode = 'run'; fox.t = 0;
  fox.dir = norm(sub(spot, from));
  fox.trail = freshTrail(from, fox.dir, fox.R * 16);
};

/** Drops the star onto the nearest island in view, for the fox to pounce on. */
export const dropStar = (scene: TundraScene, cam: Cam) => {
  const { star, fox } = scene.life;
  const near = islandsInView(scene, cam);
  if (!near.length) return;
  const pick = near[Math.floor(Math.random() * near.length)];
  star.mode = 'fall'; star.island = pick.i; star.t = 0;
  const spot = pick.isl.spots[0];
  star.spot = [spot[0], spot[1] - fox.R * 0.5, spot[2]];
};

/** Has the fox catch the star in the air now (a somersault). */
export const flipFox = (scene: TundraScene, cam: Cam) => catchInAir(scene, scene.life, cam);

void dot;
export type { Island };
