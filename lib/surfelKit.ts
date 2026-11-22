/**
 * The pieces every surfel world shares (the tundra and the canyon; the space,
 * sky, hot pot and origami pages keep their own copies): the scene's buffers
 * and bodies, builders for spheres, ellipsoids and tubes, posing bodies into
 * the transform texture, and the camera maths. See the pixel-3d skill for how
 * the pipeline fits together, and lib/surfelView.ts for the renderer.
 *
 * No DOM. Coordinates are CSS pixels: x across the page, y down it, z towards
 * the viewer; the plane z = 0 scrolls exactly with the content. Up is -y.
 */

import { DISC, GOLDEN, IDENTITY, V3, cross, dot, mul3, norm, rotY, rotate } from './space/space';

export { DISC, GOLDEN, IDENTITY, SPACING, cross, dot, fbm, focalFor, mul3, mulberry, norm, rotX, rotY, rotZ, rotate, screenClearance } from './space/space';
export type { V3, Disc } from './space/space';

/** Shades in every ramp, darkest first. */
export const SHADES = 6;
/** Floats per surfel: x y z, nx ny nz, radius, material, albedo, object, flags. */
export const SOLID_STRIDE = 11;
/** Floats per glow: x y z, radius, r g b, object, flags, seed, stream length. */
export const GLOW_STRIDE = 11;
/** Texels per object in the transform texture: three rows of a 3x4 matrix, a spare, then its state. */
export const OBJ_TEXELS = 5;

/** Surfel flags. */
export const F = {
  /** Albedo is the shade: no lighting. */
  emissive: 1,
  /** Lit from either side (wings, feathers, leaves). */
  twoSided: 2,
  /** Sways side to side with height above the object's wobble base. */
  wobble: 8,
  /** Hidden while the object blinks (its state over a half). */
  eye: 16,
  /** Bright streaks run down it (falling water, icefalls). */
  flow: 128,
  /** Streams out behind (local -x) and ripples, more the further back it reaches past the object's wobble base. */
  trail: 256,
  /** Shown only while the object's state is over a half. */
  lit: 1024,
  /**
   * Burns: as the body's char (`extra[0]`) rises from 0 to 1 the surfel turns to char, from the
   * bottom of the body up (its height is `extra[1]`), speckled, with a glowing ember edge.
   */
  char: 2048,
} as const;

/** Glow flags. */
export const G = {
  /** Moves out along local +x its stream length, growing and fading. */
  stream: 1,
  flicker: 2,
  /** Only as bright as the object's state. */
  gate: 16,
  /** Falls down (local +y) its stream length, fading: snow, ash, or sparks rising if the length is negative. */
  rain: 32,
  /** Paints its own colour over the sky rather than adding light. */
  paint: 64,
} as const;

export interface Body {
  kind: string;
  name: string;
  /** Centre at time 0. */
  pos: V3;
  radius: number;
  base: number[];
  spin: number;
  spin0: number;
  drift?: { vx: number; min: number; max: number };
  /** A gentle drift round its spot. */
  bob?: { amp: number; rate: number; phase: number };
  /** Set each frame by behaviour; for an attached part only `rot` is used, relative to its parent. */
  live?: { c: V3; rot: number[] };
  scale?: V3;
  attach?: { parent: number; offset: V3 };
  /** Wobble amount, wobble base, blink or gate, phase. */
  params?: [number, number, number, number];
  /** A spare texel for the shaders: char and height for burning plants. */
  extra?: [number, number, number, number];
}

/** What every surfel world's scene has; each adds its own landmarks and life. */
export interface SceneBase {
  solid: Float32Array;
  solidCount: number;
  glow: Float32Array;
  glowCount: number;
  bodies: Body[];
  focal: number;
  viewW: number;
  viewH: number;
  pageH: number;
  /** Every body's centre and rotation as last posed. */
  centres?: V3[];
  rots?: number[][];
}

export class Builder {
  solid: number[] = [];
  glow: number[] = [];
  bodies: Body[] = [];

  body(b: Partial<Body> & { kind: string; pos: V3 }): number {
    this.bodies.push({ name: b.kind, radius: 0, base: IDENTITY, spin: 0, spin0: 0, ...b });
    return this.bodies.length - 1;
  }

  surfel(p: V3, n: V3, r: number, mat: number, alb: number, obj: number, flags = 0) {
    this.solid.push(p[0], p[1], p[2], n[0], n[1], n[2], r, mat, alb, obj, flags);
  }

  glowAt(p: V3, r: number, col: V3, obj: number, flags = 0, seed = Math.random(), len = 0) {
    this.glow.push(p[0], p[1], p[2], r, col[0], col[1], col[2], obj, flags, seed, len);
  }

  /** The buffers, ready for the view (and for sending from a worker). */
  pack() {
    return {
      solid: new Float32Array(this.solid),
      solidCount: this.solid.length / SOLID_STRIDE,
      glow: new Float32Array(this.glow),
      glowCount: this.glow.length / GLOW_STRIDE,
      bodies: this.bodies,
    };
  }
}

export type Surface = (d: V3) => { mat: number; alb: number; n?: V3; h?: number; flags?: number } | null;

/** Cover a sphere of radius R, centred at `c` in its body's frame, with surfels spaced `sp` apart. */
export const sphere = (B: Builder, obj: number, R: number, sp: number, surface: Surface, c: V3 = [0, 0, 0], flags = 0) => {
  const N = Math.max(12, Math.round((4 * Math.PI * R * R) / (sp * sp)));
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N;
    const r = Math.sqrt(1 - y * y);
    const phi = i * GOLDEN;
    const d: V3 = [Math.cos(phi) * r, y, Math.sin(phi) * r];
    const s = surface(d);
    if (!s) continue;
    const k = R * (1 + (s.h ?? 0));
    B.surfel([c[0] + d[0] * k, c[1] + d[1] * k, c[2] + d[2] * k], s.n ?? d, sp * DISC, s.mat, s.alb, obj, flags | (s.flags ?? 0));
  }
};

/** An ellipsoid with semi-axes `ax`, centred at `c`: for bodies, snouts, wings and feathers. */
export const ellipsoid = (B: Builder, obj: number, ax: V3, sp: number, surface: Surface, c: V3 = [0, 0, 0], flags = 0) => {
  const mean = (ax[0] * ax[1] + ax[1] * ax[2] + ax[0] * ax[2]) / 3;
  const N = Math.max(12, Math.round((4 * Math.PI * mean) / (sp * sp)));
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N;
    const r = Math.sqrt(1 - y * y);
    const phi = i * GOLDEN;
    const d: V3 = [Math.cos(phi) * r, y, Math.sin(phi) * r];
    const s = surface(d);
    if (!s) continue;
    const n = norm([d[0] / ax[0], d[1] / ax[1], d[2] / ax[2]]);
    B.surfel([c[0] + d[0] * ax[0], c[1] + d[1] * ax[1], c[2] + d[2] * ax[2]], s.n ?? n, sp * DISC, s.mat, s.alb, obj, flags | (s.flags ?? 0));
  }
};

/** A tube along a path (legs, horns, feathers, trunks): rings of surfels, `radius(u)` thick a share `u` of the way along. */
export const tube = (B: Builder, obj: number, path: V3[], radius: (u: number) => number, sp: number, surface: (u: number, n: V3) => { mat: number; alb: number }, flags = 0) => {
  let run = 0;
  let next = 0;
  const total = path.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1], p[2] - path[i - 1][2]) : 0), 0);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const ref: V3 = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const e1 = norm(cross(t, ref));
    const e2 = cross(t, e1);
    while (next <= run + seg) {
      const f = (next - run) / Math.max(seg, 1e-6);
      const c: V3 = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
      const u = next / Math.max(total, 1e-6);
      const r = radius(u);
      const n = Math.max(4, Math.round((2 * Math.PI * r) / sp));
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * Math.PI * 2;
        const d: V3 = [e1[0] * Math.cos(ang) + e2[0] * Math.sin(ang), e1[1] * Math.cos(ang) + e2[1] * Math.sin(ang), e1[2] * Math.cos(ang) + e2[2] * Math.sin(ang)];
        const s = surface(u, d);
        B.surfel([c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r], d, Math.max(sp, (2 * Math.PI * r) / n) * DISC, s.mat, s.alb, obj, flags);
      }
      next += sp * 0.8;
    }
    run += seg;
  }
};

export const hexToRgb = (hex: string): V3 => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];
export const hash2 = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// ------------------------------------------------------------------ vectors ---

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scl = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Rodrigues: `v` turned by `a` round unit axis `u`. */
export const turn = (v: V3, u: V3, a: number): V3 => {
  const c = Math.cos(a), s = Math.sin(a);
  const d = dot(u, v);
  const x = cross(u, v);
  return [v[0] * c + x[0] * s + u[0] * d * (1 - c), v[1] * c + x[1] * s + u[1] * d * (1 - c), v[2] * c + x[2] * s + u[2] * d * (1 - c)];
};

/** `dir` turned towards `goal` by at most `rate` radians. */
export const steer = (dir: V3, goal: V3, rate: number): V3 => {
  const ang = Math.acos(clamp(dot(dir, goal), -1, 1));
  if (ang < 1e-4) return dir;
  const axis = cross(dir, goal);
  const al = len(axis);
  if (al < 1e-6) return norm(turn(dir, [0, 0, 1], Math.min(ang, rate)));
  return norm(turn(dir, scl(axis, 1 / al), Math.min(ang, rate)));
};

/** A rotation (columns) with local +x along `fwd` and local -y as near `up` as it can be. */
export const frameAlong = (fwd: V3, up: V3 = [0, -1, 0]): number[] => {
  const x = norm(fwd);
  const k = up[0] * x[0] + up[1] * x[1] + up[2] * x[2];
  let d: V3 = [x[0] * k - up[0], x[1] * k - up[1], x[2] * k - up[2]];
  if (Math.hypot(d[0], d[1], d[2]) < 1e-4) d = cross(x, [0, 0, 1]);
  const y = norm(d);
  const z = cross(x, y);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
};

/** Up, turned round the direction of travel by `roll`. */
export const rolledUp = (fwd: V3, roll: number): V3 => turn([0, -1, 0], norm(fwd), roll);

/** A path something long follows (a tail, a train of feathers): points with their distance along it, and the roll there. */
export type Trail = { p: V3; s: number; roll: number }[];

/** The point `back` along the trail behind its newest end, and the roll there. */
export const along = (trail: Trail, back: number): { p: V3; roll: number } => {
  const end = trail[trail.length - 1].s;
  const target = end - back;
  let lo = 0, hi = trail.length - 1;
  if (target <= trail[0].s) return trail[0];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (trail[m].s < target) lo = m; else hi = m; }
  const a = trail[lo], b = trail[hi];
  const t = (target - a.s) / Math.max(1e-6, b.s - a.s);
  return { p: lerp3(a.p, b.p, t), roll: a.roll + (b.roll - a.roll) * t };
};

/** Adds `p` to the trail's head (if it has moved) and drops what's more than `keep` behind it. */
export const extendTrail = (trail: Trail, p: V3, roll: number, keep: number) => {
  const last = trail[trail.length - 1];
  const moved = len(sub(p, last.p));
  if (moved > 1.5) trail.push({ p: [...p] as V3, s: last.s + moved, roll });
  while (trail.length > 2 && trail[trail.length - 1].s - trail[1].s > keep) trail.shift();
};

/** A straight trail `length` long behind `p`, heading `dir`. */
export const freshTrail = (p: V3, dir: V3, length: number): Trail => [{ p: sub(p, scl(dir, length)), s: 0, roll: 0 }, { p: [...p] as V3, s: length, roll: 0 }];

// ------------------------------------------------------------------- camera ---

/** The camera, as the view draws with it. */
export interface Cam { viewW: number; viewH: number; scrollY: number; offX: number; offY: number }

/** Where a world point lands in the window, in CSS pixels. */
export const toScreen = (scene: SceneBase, cam: Cam, w: V3): [number, number] => {
  const sc = scene.focal / (scene.focal - w[2]);
  return [cam.viewW / 2 + (w[0] - cam.viewW / 2 - cam.offX) * sc + cam.offX, cam.viewH / 2 + (w[1] - cam.scrollY - cam.viewH / 2 - cam.offY) * sc + cam.offY];
};

/** The world point at depth `z` that lands on window point (`sx`, `sy`). */
export const fromScreen = (scene: SceneBase, cam: Cam, sx: number, sy: number, z: number): V3 => {
  const sc = scene.focal / (scene.focal - z);
  return [(sx - cam.viewW / 2 - cam.offX) / sc + cam.viewW / 2 + cam.offX, (sy - cam.viewH / 2 - cam.offY) / sc + cam.scrollY + cam.viewH / 2 + cam.offY, z];
};

export const inView = (scene: SceneBase, cam: Cam, p: V3, margin: number) => {
  const [x, y] = toScreen(scene, cam, p);
  return x > -margin && x < cam.viewW + margin && y > -margin && y < cam.viewH + margin;
};

/**
 * Whether a window point lies over the hero's words, which the big creatures keep clear of:
 * the left and middle of the opening view on a desktop, everything below the photo on a phone.
 */
export const overHero = (cam: Cam, x: number, y: number) => {
  const py = y + cam.scrollY;
  if (cam.viewW < 640) return py > cam.viewH * 0.36 && py < cam.viewH * 1.1;
  return x > cam.viewW * 0.12 && x < cam.viewW * 0.66 && py < cam.viewH * 0.88;
};

/** A body's world point for local point `local`, as last posed. */
export const worldOf = (scene: SceneBase, body: number, local: V3): V3 => {
  const c = scene.centres?.[body] ?? scene.bodies[body].pos;
  const w = rotate(scene.rots?.[body] ?? scene.bodies[body].base, local);
  return [c[0] + w[0], c[1] + w[1], c[2] + w[2]];
};

// ------------------------------------------------------------------ posing ---

/** Where a free body (not attached, not driven) is at time `t`. */
export const centreAt = (b: Body, t: number): V3 => {
  if (b.drift) {
    const span = b.drift.max - b.drift.min;
    const x = b.drift.min + ((((b.pos[0] - b.drift.min + t * b.drift.vx) % span) + span) % span);
    return [x, b.pos[1], b.pos[2]];
  }
  if (b.bob) {
    const a = t * b.bob.rate + b.bob.phase;
    return [b.pos[0] + Math.sin(a * 0.7) * b.bob.amp * 0.4, b.pos[1] + Math.sin(a) * b.bob.amp, b.pos[2]];
  }
  return b.pos;
};

/**
 * Writes every body's transform at time `t` (seconds) into `out`: three rows of
 * a 3x4 matrix, a spare texel, and its state. Attached parts ride their
 * parents, which come first.
 */
export const poseBodies = (scene: SceneBase, t: number, out: Float32Array) => {
  const { bodies } = scene;
  const centres: V3[] = scene.centres && scene.centres.length === bodies.length ? scene.centres : new Array(bodies.length);
  const rots: number[][] = scene.rots && scene.rots.length === bodies.length ? scene.rots : new Array(bodies.length);
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    let c: V3;
    let rot: number[];
    if (b.attach) {
      const pr = rots[b.attach.parent];
      const ps = bodies[b.attach.parent].scale ?? [1, 1, 1];
      const off = rotate(pr, [b.attach.offset[0] * ps[0], b.attach.offset[1] * ps[1], b.attach.offset[2] * ps[2]]);
      const pc = centres[b.attach.parent];
      c = [pc[0] + off[0], pc[1] + off[1], pc[2] + off[2]];
      rot = mul3(pr, b.live?.rot ?? b.base);
    } else if (b.live) {
      c = b.live.c;
      rot = b.live.rot;
    } else {
      c = centreAt(b, t);
      rot = b.spin ? mul3(b.base, rotY(b.spin0 + t * b.spin)) : b.base;
    }
    centres[i] = c;
    rots[i] = rot;
    // Attached parts shrink with their parent, so a whole creature can grow from nothing.
    const own = b.scale ?? [1, 1, 1];
    const ps = b.attach ? bodies[b.attach.parent].scale : undefined;
    const sc = ps ? [own[0] * ps[0], own[1] * ps[1], own[2] * ps[2]] : own;
    const o = i * OBJ_TEXELS * 4;
    out[o] = rot[0] * sc[0]; out[o + 1] = rot[1] * sc[1]; out[o + 2] = rot[2] * sc[2]; out[o + 3] = c[0];
    out[o + 4] = rot[3] * sc[0]; out[o + 5] = rot[4] * sc[1]; out[o + 6] = rot[5] * sc[2]; out[o + 7] = c[1];
    out[o + 8] = rot[6] * sc[0]; out[o + 9] = rot[7] * sc[1]; out[o + 10] = rot[8] * sc[2]; out[o + 11] = c[2];
    const x = b.extra;
    out[o + 12] = x ? x[0] : 0; out[o + 13] = x ? x[1] : 0; out[o + 14] = x ? x[2] : 0; out[o + 15] = x ? x[3] : 0;
    const p = b.params;
    out[o + 16] = p ? p[0] : 0; out[o + 17] = p ? p[1] : 0; out[o + 18] = p ? p[2] : 0; out[o + 19] = p ? p[3] : 0;
  }
  scene.centres = centres;
  scene.rots = rots;
};
