/**
 * The set behind each section of the heist (components/heist/Backdrops.tsx):
 * stars inside stars coming at you, splashes of ink, streaks, searchlights.
 * One shader does them all, and works out each pixel's colour in a single go
 * however many shapes are stacked up there, so a whole screen of it moves at
 * every frame for next to nothing; the odd loose piece (a scratch, a falling
 * card) is a few triangles.
 */

export interface Palette { red: string; dark: string; deep: string; ink: string; coal: string; white: string; pale: string; light: string }
export const DAY: Palette = { red: '#e60012', dark: '#b8000e', deep: '#7a0009', ink: '#0a0a0b', coal: '#1b1b1f', white: '#ffffff', pale: '#ebebef', light: '#ff4a52' };
/** Through the third eye, where only what can be pressed keeps its colour. */
export const EYE: Palette = { red: '#141a3c', dark: '#0f1430', deep: '#0b0f26', ink: '#05060f', coal: '#0a0d20', white: '#2b3363', pale: '#20274f', light: '#2b3363' };

export interface View {
  /** How big the set is, in CSS pixels. */
  w: number;
  h: number;
  /** Canvas pixels to a CSS one. */
  scale: number;
  /** Seconds since the section came on. */
  t: number;
  /** Where the thing it's all behind stands in the set, and how big that is. */
  x: number;
  y: number;
  r: number;
}

const TAU = Math.PI * 2;
/** The same number for the same whole numbers. */
const chance = (a: number, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

/* --- the shader ------------------------------------------------------------------------------------------ */

const WHOLE_VS = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.), 0., 1.); }`;

const SET_FS = `#version 300 es
precision highp float;
uniform vec2 u_size;
uniform float u_tall;              // How tall the canvas is: the set's in the top of it.
uniform float u_scale;
uniform vec4 u_far, u_near;        // Stars inside stars: the middle (x, y), the smallest one's size, their turn.
uniform vec4 u_farLook, u_nearLook; // How much bigger each is than the last, how many colours, which is first.
uniform vec3 u_farInk[4], u_nearInk[4];
uniform float u_rays[36];
uniform bool u_inside;             // Whether the splash has stars of its own in it.
uniform vec4 u_splash;             // How many corners, its turn, how far it reaches, how far without its edge.
uniform vec3 u_splashEdge, u_splashInk;
uniform vec4 u_dots, u_dotsLook;   // Where they start, how wide they go, their turn; size, rows, up or down.
uniform vec3 u_dotsInk;
uniform bool u_slashed, u_lit;
uniform vec2 u_slash[15];
uniform vec3 u_slashEdge, u_slashInk;
uniform vec4 u_lights[3];
uniform vec3 u_lightsInk;
uniform sampler2D u_city;
out vec4 o;

/** How much of a pixel is inside something, by how far in its middle is. */
float cover(float d) { return clamp(d * u_scale + .5, 0., 1.); }

const float STEP = 1.2566371, LEAN = 1.1386400, REACH = .4188500;
int which(float j, vec4 look) { int n = int(look.y); return ((int(j) - int(look.z)) % n + n) % n; }
/** A star's five arms are one, folded; how far out along it says which of the stars this is in, and how near an edge. */
vec3 nested(vec2 p, vec4 at, vec4 look, vec3 ink[4]) {
  p -= at.xy;
  float a = atan(p.x, -p.y) - at.w;
  a = abs(mod(a + STEP * .5, STEP) - STEP * .5);
  float d = max(length(p) * cos(a - LEAN), .001), least = REACH * at.z;
  float j = max(ceil(log(d / least) / log(look.x)), 0.), edge = least * pow(look.x, j);
  vec3 c = ink[which(j, look)];
  c = mix(c, ink[which(j + 1., look)], clamp(.5 - (edge - d) * u_scale, 0., .5));
  return j > 0. ? mix(c, ink[which(j - 1., look)], clamp(.5 - (d - edge / look.x) * u_scale, 0., .5)) : c;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x / u_scale, u_tall - gl_FragCoord.y / u_scale);
  vec3 c = nested(p, u_far, u_farLook, u_farInk);
  if (u_lit) {
    for (int i = 0; i < 3; i++) {
      vec2 q = p - u_lights[i].xy, way = u_lights[i].zw;
      c = mix(c, u_lightsInk, cover(dot(q, way) * .0852 - abs(q.x * way.y - q.y * way.x)));
    }
    vec4 city = textureLod(u_city, p / u_size, 0.);
    c = c * (1. - city.a) + city.rgb;
  }
  if (u_splash.x > 0.) {
    vec2 q = p - u_far.xy;
    float n = u_splash.x, f = fract((atan(q.y, q.x) - u_splash.y) / 6.2831853) * n;
    int i = int(f), k = i + 1 == int(n) ? 0 : i + 1;
    float a = u_splash.y + float(i) * 6.2831853 / n, b = a + 6.2831853 / n;
    vec2 v = u_rays[i] * vec2(cos(a), sin(a)), e = u_rays[k] * vec2(cos(b), sin(b)) - v, out1 = normalize(vec2(e.y, -e.x));
    float d = dot(q, out1), reach = dot(v, out1);
    c = mix(c, u_splashEdge, cover(reach * u_splash.z - d));
    float in1 = cover(reach * u_splash.w - d);
    if (in1 > 0.) c = mix(c, u_inside ? nested(p, u_near, u_nearLook, u_nearInk) : u_splashInk, in1);
  }
  if (u_slashed) {
    float f = clamp((p.x + 60.) / (u_size.x + 120.), 0., .9999) * 14.;
    int i = int(f);
    vec2 at = mix(u_slash[i], u_slash[i + 1], fract(f));
    float d = min(p.y - at.x, at.y - p.y) * .92;
    c = mix(mix(c, u_slashEdge, cover(d + 9.)), u_slashInk, cover(d));
  }
  if (u_dots.z > 0.) {
    vec2 q = p - u_dots.xy;
    float s = sin(u_dots.w), k = cos(u_dots.w), size = u_dotsLook.x, rows = u_dotsLook.y, row = 0., m = 0.;
    q = vec2(q.x * k + q.y * s, (q.y * k - q.x * s) * u_dotsLook.z);
    if (q.x > 0. && q.x < u_dots.z) {
      row = floor(q.y / size * 2.);
      for (float i = row - 1.; i < row + 1.5; i++) {
        if (i < 0. || i >= rows) continue;
        float x = q.x / size - mod(i, 2.) * .5;
        m = max(m, cover(size * .44 * pow(1. - i / rows, .75) - length(vec2((x - floor(x + .5)) * size, q.y - (i + .5) * size * .5))));
      }
    }
    c = mix(c, u_dotsInk, m);
  }
  o = vec4(c, 1.);
}`;

const PIECE_VS = `#version 300 es
layout(location = 0) in vec3 a_at;
layout(location = 1) in vec3 a_ink;
uniform vec2 u_canvas;
out vec4 v;
void main() { v = vec4(a_ink, a_at.z); gl_Position = vec4(a_at.x / u_canvas.x * 2. - 1., 1. - a_at.y / u_canvas.y * 2., 0., 1.); }`;
const PIECE_FS = `#version 300 es
precision mediump float;
in vec4 v;
out vec4 o;
void main() { o = v; }`;

/** Sets the graphics card compiling, without waiting for it: `ready` says when it's done, and `failed` if it couldn't. */
const compile = (gl: WebGL2RenderingContext, vs: string, fs: string) => {
  const program = gl.createProgram(), aside = gl.getExtension('KHR_parallel_shader_compile');
  for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const shader = gl.createShader(type);
    if (!shader) continue;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  let done = false;
  const places = new Map<string, WebGLUniformLocation | null>();
  return {
    program,
    failed: false,
    ready() {
      if (done) return true;
      if (aside && !gl.getProgramParameter(program, aside.COMPLETION_STATUS_KHR)) return false;
      done = true;
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        this.failed = true;
        if (import.meta.env.DEV) for (const s of gl.getAttachedShaders(program) ?? []) console.error(gl.getShaderInfoLog(s));
      }
      return true;
    },
    at: (name: string) => { if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name)); return places.get(name) ?? null; },
  };
};
type Program = ReturnType<typeof compile>;

/** What a set paints with, in CSS pixels. Each call is a layer of the shader, or loose pieces over it. */
class Brush {
  private pieces = new Float32Array(6 * 4096);
  private filled = 0;
  constructor(private gl: WebGL2RenderingContext, private set: Program) {}

  /** Nothing on it yet. */
  begin() {
    const { gl, set } = this;
    for (const layer of ['u_inside', 'u_slashed', 'u_lit']) gl.uniform1i(set.at(layer), 0);
    for (const layer of ['u_splash', 'u_dots']) gl.uniform4f(set.at(layer), 0, 0, 0, 0);
  }

  private ink(name: string, colour: string) { this.gl.uniform3fv(this.set.at(name), rgb(colour)); }

  /** Stars inside stars, each `every` seconds behind the last, growing till they're off the screen. */
  stars(which: 'far' | 'near', { x, y, t }: Pick<View, 'x' | 'y' | 't'>, colours: string[], { every = 1.5, grow = 1.26, turn = 0.1, spin = 0.03, from = 5 } = {}) {
    const { gl, set } = this, step = t / every + 40, first = Math.floor(step);
    gl.uniform4f(set.at(`u_${which}`), x, y, from * grow ** (step - first), (turn + t * spin) % TAU);
    gl.uniform4f(set.at(`u_${which}Look`), grow, colours.length, first % colours.length, 0);
    if (which === 'near') gl.uniform1i(set.at('u_inside'), 1);
    gl.uniform3fv(set.at(`u_${which}Ink`), [0, 1, 2, 3].flatMap(i => rgb(colours[i % colours.length])));
  }

  /** A splash round the middle, every other point long and all of them stirring, with an edge round it. */
  splash(r: number, points: number, t: number, edge: string, inside: string, { waist = 0.62, wild = 0.2, turn = 0, seed = 0, rim = 0.94 } = {}) {
    const { gl, set } = this;
    const rays = Array.from({ length: points * 2 }, (_, i) => (i % 2 ? waist : 1) + (chance(i, seed) - 0.5) * wild + Math.sin(t * (1.6 + chance(i, seed + 7)) + i * 2.4) * 0.024);
    gl.uniform1fv(set.at('u_rays'), rays);
    gl.uniform4f(set.at('u_splash'), points * 2, turn, r, r * rim);
    this.ink('u_splashEdge', edge);
    this.ink('u_splashInk', inside);
  }

  /** Dots dwindling away from an edge: `up` from it, or down. */
  dots(colour: string, x: number, y: number, wide: number, turn: number, { size = 24, rows = 18, up = false } = {}) {
    const { gl, set } = this;
    gl.uniform4f(set.at('u_dots'), x, y, wide, turn);
    gl.uniform4f(set.at('u_dotsLook'), size, rows, up ? -1 : 1, 0);
    this.ink('u_dotsInk', colour);
  }

  /** Right across the window, from the tops to the bottoms of fifteen places along it. */
  slash(ends: number[], edge: string, colour: string) {
    this.gl.uniform1i(this.set.at('u_slashed'), 1);
    this.gl.uniform2fv(this.set.at('u_slash'), ends);
    this.ink('u_slashEdge', edge);
    this.ink('u_slashInk', colour);
  }

  /** Three searchlights: where each stands and the way it's pointing. */
  lights(beams: [number, number, number][], colour: string) {
    this.gl.uniform1i(this.set.at('u_lit'), 1);
    // They're as wide as a lamp where they start, so the point they spread from is a little behind it.
    this.gl.uniform4fv(this.set.at('u_lights'), beams.flatMap(([x, y, a]) => [x - Math.cos(a) * 94, y - Math.sin(a) * 94, Math.cos(a), Math.sin(a)]));
    this.ink('u_lightsInk', colour);
  }

  /** A loose flat piece with its corners in order, softened by a pixel all round. */
  piece(colour: string, points: number[][], soft: number) {
    const [r, g, b] = rgb(colour), n = points.length;
    const put = ([x, y]: number[], a: number) => { this.pieces.set([x, y, a, r, g, b], this.filled); this.filled += 6; };
    if (this.filled + n * 9 * 6 > this.pieces.length) return;
    let area = 0;
    for (let i = 0; i < n; i++) { const p = points[i], q = points[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
    const way = Math.sign(area) || 1;
    for (let i = 0; i < n; i++) {
      const p = points[i], q = points[(i + 1) % n];
      if (i && i < n - 1) { put(points[0], 1); put(p, 1); put(q, 1); }
      const dx = q[0] - p[0], dy = q[1] - p[1], long = Math.hypot(dx, dy) || 1, ox = (dy / long) * way * soft, oy = (-dx / long) * way * soft;
      const po = [p[0] + ox, p[1] + oy], qo = [q[0] + ox, q[1] + oy];
      put(p, 1); put(q, 1); put(qo, 0);
      put(p, 1); put(qo, 0); put(po, 0);
    }
  }
  take() { const got = this.pieces.subarray(0, this.filled); this.filled = 0; return got; }
}

/* --- the sets ---------------------------------------------------------------------------------------------- */

type Paint = (brush: Brush, view: View, ink: Palette) => void;

const SETS = {
  /** The opening: red on red, with Evan in front of a splash of ink with stars of its own inside it. */
  home: (brush, view, ink) => {
    brush.stars('far', view, [ink.red, ink.dark]);
    brush.dots(ink.ink, -20, view.h + 4, view.w * 0.62, 0.03, { size: 26, rows: 20, up: true });
    brush.splash(view.r * 1.84, 13, view.t, ink.white, ink.ink, { waist: 0.6, wild: 0.34, turn: 0.1, seed: 3 });
    brush.stars('near', view, [ink.ink, ink.coal, ink.ink, ink.red], { every: 0.9, turn: -0.14, spin: -0.05, from: view.r * 0.4 });
  },
  /** The wall the cards are pinned to, in the dark, with ink flung at it. */
  projects: (brush, view, ink) => {
    brush.stars('far', view, [ink.ink, ink.coal], { every: 2, turn: 0.2, spin: 0.02 });
    brush.splash(view.r * 1.42, 17, view.t, ink.white, ink.red, { waist: 0.66, wild: 0.42, turn: 0.3, seed: 11, rim: 0.958 });
    brush.dots(ink.red, -20, view.h - 180, view.w * 0.8, -0.05);
  },
  /** The chat: red, with somebody's brush dragged across it again and again. */
  experience: (brush, view, ink) => {
    const { w, h, t, scale } = view;
    brush.stars('far', { x: w * 0.72, y: h * 0.4, t }, [ink.red, ink.dark], { every: 2.2, turn: -0.2, spin: -0.02 });
    const wide = Math.hypot(w, h), cos = Math.cos(-0.16), sin = Math.sin(-0.16);
    const at = (x: number, y: number) => [w / 2 + x * cos - y * sin, h / 2 + x * sin + y * cos];
    // Scratches: each a thin sliver that crosses, waits its turn and comes again somewhere else.
    for (let i = 0; i < 16; i++) {
      const lap = t * (0.16 + chance(i) * 0.2) + chance(i, 1), n = Math.floor(lap), p = lap - n;
      const y = (chance(i, n + 2) - 0.5) * wide, thick = 2 + chance(i, n + 3) * 9, long = wide * (0.2 + chance(i, n + 4) * 0.5);
      const x = -wide * 0.5 - long + p * (wide + long * 2);
      brush.piece(ink.ink, [at(x, y), at(x + long * 0.7, y - thick), at(x + long, y - thick * 0.3), at(x + long * 0.5, y + thick * 0.6)], 1 / scale);
    }
  },
  /** Black, slashed right across. */
  education: (brush, view, ink) => {
    const { w, h, t, x, y, r } = view, half = h * 0.24;
    brush.stars('far', view, [ink.ink, ink.coal], { every: 2.4, turn: 0.1, spin: 0.02 });
    const tear = (i: number) => (chance(i, 3) - 0.5) * half * 0.5 + Math.sin(t * (1.4 + chance(i, 20)) + i * 2.1) * 5;
    brush.slash(Array.from({ length: 15 }, (_, i) => {
      const at = i / 14, py = y + r * 0.5 - (-60 + at * (w + 120) - x) * 0.34, swell = half * (0.55 + 0.6 * Math.sin(at * Math.PI));
      return [py - swell + tear(i), py + swell + tear(i + 40)];
    }).flat(), ink.white, ink.red);
  },
  /** Paper white, with one big star. */
  skills: (brush, view, ink) => {
    brush.stars('far', view, [ink.white, ink.pale], { every: 2, turn: 0.12, spin: 0.02 });
    brush.splash(view.r * 1.4, 15, view.t, ink.ink, ink.ink, { waist: 0.68, wild: 0.26, turn: 0.2, seed: 5, rim: 0.957 });
    brush.stars('near', view, [ink.red, ink.ink, ink.white, ink.ink], { every: 1.1, grow: 1.34, turn: 0.16, spin: 0.06, from: 14 });
  },
  /** The city at night, searchlights over it, and cards coming down like snow. */
  contact: (brush, view, ink) => {
    const { w, h, t, scale } = view;
    brush.stars('far', { x: w / 2, y: h * 0.42, t }, [ink.red, ink.dark], { every: 1.8, turn: 0.1, spin: 0.03 });
    brush.lights([[0.16, 0, 0.5], [0.86, 2, 0.43], [0.52, 4, 0.36]].map(([at, phase, speed]) => [w * at, h * 1.02, -Math.PI / 2 + Math.sin(t * speed + phase) * 0.55]), ink.light);
    for (let i = 0; i < 18; i++) {
      const near = 0.5 + chance(i, 60), fall = (t * (26 + 34 * near) + chance(i, 61) * h * 1.2) % (h * 1.2) - h * 0.1;
      const x = chance(i, 62) * w + Math.sin(t * 0.8 + i) * 34, turn = t * (0.5 + chance(i, 63)) + i, flip = Math.cos(t * (1.6 + chance(i, 64)) + i * 2), s = 15 * near;
      const cos = Math.cos(turn), sin = Math.sin(turn), at = (u: number, v: number) => [x + (u * cos - v * flip * sin) * s, fall + (u * sin + v * flip * cos) * s];
      brush.piece(flip > 0 ? ink.white : ink.ink, [at(-1, -0.62), at(1, -0.62), at(1, 0.62), at(-1, 0.62)], 1 / scale);
      if (flip > 0.2) brush.piece(ink.red, [at(-0.5, -0.3), at(0.5, -0.3), at(0, 0.4)], 1 / scale);
    }
  },
} satisfies Record<string, Paint>;
export type SetName = keyof typeof SETS;

/** The city leaning in from both sides, drawn once for each size of window. */
const skyline = (w: number, h: number, scale: number, ink: Palette) => {
  const sheet = document.createElement('canvas');
  sheet.width = Math.max(1, Math.round(w * scale));
  sheet.height = Math.max(1, Math.round(h * scale));
  const c = sheet.getContext('2d');
  if (!c) return sheet;
  c.scale(scale, scale);
  const poly = (colour: string, points: number[][]) => {
    c.fillStyle = colour;
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.closePath();
    c.fill();
  };
  /** A row of towers along the bottom, tallest at the sides, each leaning towards the middle. */
  const row = (colour: string, seed: number, tall: number, wide: number, windows: string) => {
    for (let i = 0, x = -30; x < w + 30; i++) {
      const bw = wide * (0.7 + chance(i, seed) * 0.9), mid = (x + bw / 2 - w / 2) / (w / 2);
      const bh = h * tall * (0.34 + 0.75 * Math.abs(mid) ** 1.3 + (chance(i, seed + 1) - 0.5) * 0.24), lean = -mid * bh * 0.2;
      const slope = (chance(i, seed + 2) - 0.5) * 30, base = h + 10;
      poly(colour, [[x, base], [x + lean, base - bh + slope], [x + bw * 0.4 + lean, base - bh - 6 + slope * 0.4], [x + bw * 0.42 + lean, base - bh - 14 - chance(i, 9) * 30], [x + bw * 0.6 + lean, base - bh - 10 - chance(i, 9) * 30], [x + bw * 0.6 + lean, base - bh - 4], [x + bw * 0.94 + lean, base - bh], [x + bw, base]]);
      if (windows) for (let k = 0; k < 12; k++) {
        const u = 0.14 + 0.24 * Math.floor(chance(i * 13 + k, seed) * 4), v = 0.1 + 0.075 * Math.floor(chance(i * 13 + k, seed + 5) * 10), lx = x + bw * u + lean * v;
        poly(windows, [[lx, base - bh * v], [lx + lean * 0.03, base - bh * (v + 0.034)], [lx + bw * 0.1 + lean * 0.03, base - bh * (v + 0.034)], [lx + bw * 0.1, base - bh * v]]);
      }
      x += bw * 0.96;
    }
  };
  row(ink.deep, 31, 0.86, w * 0.07 + 30, '');
  row(ink.ink, 47, 0.62, w * 0.08 + 40, ink.red);
  return sheet;
};

/** Gets a canvas ready to paint sets on, any of them, or gives back nothing if the browser can't. */
export const makePainter = (canvas: HTMLCanvasElement) => {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const set = compile(gl, WHOLE_VS, SET_FS), loose = compile(gl, PIECE_VS, PIECE_FS), brush = new Brush(gl, set);
  const empty = gl.createVertexArray(), pieces = gl.createVertexArray();
  gl.bindVertexArray(pieces);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const [i, from] of [[0, 0], [1, 12]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, from); }
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  let city = '';
  return {
    /** Whether the shader's compiled yet: there's no drawing till it is. */
    ready: () => set.ready() && loose.ready() && !set.failed && !loose.failed,
    /** Paints a set, or as much of it as shows: from one height in it to another, in CSS pixels. */
    draw: (name: SetName, view: View, [from, to]: [number, number], ink: Palette) => {
      const { w, h, scale } = view, tall = canvas.height / scale, foot = Math.max(0, Math.floor((tall - to) * scale));
      if (name === 'contact' && city !== `${w} ${h} ${ink.ink}`) {
        city = `${w} ${h} ${ink.ink}`;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, skyline(w, h, scale, ink));
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, foot, canvas.width, Math.max(0, Math.ceil((tall - from) * scale) - foot));
      gl.useProgram(set.program);
      gl.uniform2f(set.at('u_size'), w, h);
      gl.uniform1f(set.at('u_tall'), tall);
      gl.uniform1f(set.at('u_scale'), scale);
      brush.begin();
      SETS[name](brush, view, ink);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const got = brush.take();
      if (!got.length) return;
      gl.useProgram(loose.program);
      gl.uniform2f(loose.at('u_canvas'), canvas.width / scale, tall);
      gl.enable(gl.BLEND);
      gl.bindVertexArray(pieces);
      gl.bufferData(gl.ARRAY_BUFFER, got, gl.STREAM_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, got.length / 6);
    },
    gone: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
};
