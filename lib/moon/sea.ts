/**
 * What the full-moon page sinks through, in WebGL2: the moon seen from under
 * the water, the light on the surface overhead, and below them a drowned city
 * that the camera comes down into as the page is scrolled. Everything's flat
 * and few-coloured, like a cel, and drawn in four quick passes: the water (one
 * triangle over the screen), the city (one mesh), and the drifting glass and
 * bubbles.
 *
 * In the dark hour the water turns green, the windows go out, and a tower
 * that isn't there by day climbs out of the end of the street.
 */

export interface SeaView {
  /** The window, in CSS pixels, and canvas pixels to one of them. */
  w: number; h: number; scale: number;
  /** Seconds. */
  t: number;
  /** How far down the page: 0 at the surface, 1 on the bottom. */
  depth: number;
  /** How far the page has been scrolled, in CSS pixels. */
  scroll: number;
  /** The moon, in window coordinates; it's gone once it's off the top. */
  moon: { x: number; y: number; r: number };
  /** Which way the camera leans, -1 to 1. */
  px: number; py: number;
  /** 0 by night, 1 in the dark hour. */
  dark: number;
}

const rng = (seed: number) => {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};

/** The water's colour by depth, shared by everything that has to fade into it. */
const WATER = `
uniform float u_depth, u_dark;
vec3 ramp(float d, vec3 a, vec3 b, vec3 c, vec3 e, vec3 f, vec3 g) {
  vec3 k = mix(a, b, smoothstep(0.0, 0.11, d));
  k = mix(k, c, smoothstep(0.09, 0.27, d));
  k = mix(k, e, smoothstep(0.24, 0.5, d));
  k = mix(k, f, smoothstep(0.48, 0.76, d));
  return mix(k, g, smoothstep(0.74, 1.02, d));
}
vec3 water(float y) {
  float d = u_depth * 0.6 + y * 0.42;
  vec3 night = ramp(d, vec3(.50,.93,1.), vec3(.09,.66,1.), vec3(.04,.36,1.), vec3(.03,.13,.86), vec3(.03,.06,.5), vec3(.015,.02,.2));
  if (u_dark <= 0.0) return night;
  vec3 hour = ramp(d, vec3(.80,.93,.42), vec3(.42,.72,.26), vec3(.13,.47,.24), vec3(.04,.29,.19), vec3(.02,.16,.13), vec3(.01,.06,.06));
  return mix(night, hour, u_dark);
}`;

const FULL_VS = `#version 300 es
out vec2 v;
void main() { v = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(v * 2.0 - 1.0, 0.0, 1.0); v.y = 1.0 - v.y; }`;

/** The light on the water, once, as a tile: how far each spot is from the bright web between the cells. */
const NET_FS = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
const float N = 6.0;
vec2 hash(vec2 p) { p = mod(p, N); p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
float web(vec2 p, float seed) {
  vec2 c = floor(p), f = fract(p); float a = 9.0, b = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), q = g + 0.5 + 0.44 * sin(seed + 6.283 * hash(c + g)) - f; float d = dot(q, q);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return sqrt(b) - sqrt(a);
}
void main() { o = vec4(web(v * N, 1.0), web(v * N, 4.0), 0.0, 1.0); }`;

const WATER_FS = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform vec2 u_res; uniform float u_time; uniform vec3 u_moon; uniform sampler2D u_net;
${WATER}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float band(float x) { float i = floor(x), f = fract(x); return mix(hash(vec2(i, 3.0)), hash(vec2(i + 1.0, 3.0)), smoothstep(0.42, 0.58, f)); }
void main() {
  vec2 p = v * u_res;
  vec3 c = water(v.y);
  float near = 1.0 - smoothstep(0.0, 0.42, u_depth);
  if (near > 0.0) {
    // Beams, flat-sided, fanning down from the moon.
    vec2 m = p - vec2(u_moon.x, u_moon.y - u_moon.z * 1.6);
    float a = atan(m.x, max(m.y, 1.0));
    float beam = smoothstep(0.5, 0.56, band(a * 9.0 + u_time * 0.05)) * 0.6 + smoothstep(0.46, 0.52, band(a * 17.0 - u_time * 0.07 + 40.0)) * 0.4;
    float reach = 1.0 - smoothstep(0.2, 1.25, length(m) / u_res.y);
    c += mix(vec3(0.12, 0.34, 0.36), vec3(0.2, 0.26, 0.06), u_dark) * beam * reach * near;
    // The moon through the water: its edge wavers, and it's shaded in flat patches.
    vec2 q = (p - u_moon.xy) / u_moon.z;
    q += vec2(sin(q.y * 9.0 + u_time * 1.3) + sin(q.y * 23.0 - u_time * 1.9) * 0.4, sin(q.x * 7.0 - u_time)) * 0.011;
    float d = length(q), px = 1.5 / u_moon.z;
    c = mix(c, mix(vec3(0.55, 0.93, 1.0), vec3(0.75, 0.88, 0.4), u_dark), (1.0 - smoothstep(1.34 - px, 1.34, d)) * 0.16);
    c = mix(c, mix(vec3(0.74, 0.97, 1.0), vec3(0.85, 0.93, 0.5), u_dark), (1.0 - smoothstep(1.15 - px, 1.15, d)) * 0.26);
    if (d < 1.02) {
      vec2 g = q * 0.21 + vec2(0.31, 0.44);
      float seas = texture(u_net, g).r * 0.7 + texture(u_net, g * 2.3 + 0.2).g * 0.3;
      vec3 face = mix(vec3(1.0, 0.985, 0.86), vec3(1.0, 0.96, 0.62), u_dark);
      face = mix(face, mix(vec3(1.0, 0.94, 0.68), vec3(0.95, 0.86, 0.34), u_dark), smoothstep(0.30, 0.315, seas));
      face = mix(face, mix(vec3(0.98, 0.88, 0.52), vec3(0.86, 0.72, 0.2), u_dark), smoothstep(0.42, 0.435, seas));
      face = mix(face, vec3(1.0), smoothstep(0.93, 0.945, d));
      c = mix(c, face, 1.0 - smoothstep(1.0 - px, 1.0, d));
    }
    // The surface overhead, in perspective: a bright web, in two flat tones.
    float up = 0.40 - u_depth * 0.7 - v.y;
    if (up > 0.0) {
      float k = (0.16 + u_depth * 1.6) / up;
      vec2 s = vec2((v.x - 0.5) * u_res.x / u_res.y * k, k * 1.5);
      float w = min(texture(u_net, s * 0.42 + vec2(u_time * 0.012, u_time * 0.03)).r, texture(u_net, s * 0.34 - vec2(u_time * 0.017, u_time * 0.011)).g + 0.02);
      float lit = near * smoothstep(0.02, 0.2, up), soft = fwidth(w) + 0.004;
      float off = smoothstep(1.0, 1.5, d);
      vec3 pale = mix(vec3(0.75, 0.98, 1.0), vec3(0.93, 0.98, 0.62), u_dark);
      c = mix(c, pale, (1.0 - smoothstep(0.17 - soft, 0.17 + soft, w)) * 0.34 * lit * off);
      c = mix(c, vec3(1.0), (1.0 - smoothstep(0.065 - soft, 0.065 + soft, w)) * 0.75 * lit * off);
    }
  }
  o = vec4(c + (hash(p) - 0.5) / 200.0, 1.0);
}`;

const CITY_VS = `#version 300 es
layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_face; layout(location=2) in vec4 a_id;
uniform mat4 u_cam; uniform float u_dark;
out vec3 v_face; out vec4 v_id; out float v_far; out vec2 v_uv; out float v_high;
void main() {
  vec3 p = a_pos;
  // The tower only stands in the dark hour.
  if (a_id.w > 0.5) p.y = mix(-60.0, p.y, u_dark);
  v_face = a_face; v_id = a_id; v_high = p.y;
  v_uv = a_id.xy * a_face.xy;
  gl_Position = u_cam * vec4(p, 1.0); v_far = gl_Position.w;
}`;
/** a_face: the face's size up and across times where on it this corner is; z is how the light falls on it. */
const CITY_FS = `#version 300 es
precision highp float;
in vec3 v_face; in vec4 v_id; in float v_far; in vec2 v_uv; in float v_high; out vec4 o;
uniform vec2 u_res; uniform float u_time;
${WATER}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float y = 1.0 - gl_FragCoord.y / u_res.y;
  vec3 sea = water(y);
  vec2 at = v_uv, size = v_id.xy;
  float lit = v_face.z;
  vec3 c = sea * (0.50 + lit * 0.42) + mix(vec3(0.0, 0.05, 0.16), vec3(0.02, 0.08, 0.02), u_dark) * lit;
  vec3 line = mix(vec3(0.55, 0.93, 1.0), vec3(0.72, 0.95, 0.42), u_dark);
  vec2 px = fwidth(at);
  if (v_id.w > -0.5 && lit < 0.9) {
    // Windows, a few still lit.
    vec2 cell = vec2(3.4, 4.2), g = at / cell, f = fract(g), i = floor(g);
    float fade = 1.0 - smoothstep(0.35, 0.9, max(px.x / cell.x, px.y / cell.y));
    vec2 e = px / cell;
    float pane = smoothstep(0.2 - e.x, 0.2 + e.x, f.x) * (1.0 - smoothstep(0.8 - e.x, 0.8 + e.x, f.x)) * smoothstep(0.28 - e.y, 0.28 + e.y, f.y) * (1.0 - smoothstep(0.78 - e.y, 0.78 + e.y, f.y));
    float on = step(0.93, hash(i + v_id.z)) * (1.0 - u_dark) * (1.0 - step(0.5, v_id.w));
    c = mix(c, mix(sea * 1.22 + 0.03, vec3(0.78, 0.98, 1.0), on * 0.85), pane * fade * (0.5 + on * 0.5));
  } else if (v_id.w < -0.5) {
    // The street: a crossing at the near end, and a line down the middle.
    float stripe = step(0.5, fract(at.x / 7.0)) * step(abs(at.y - 30.0), 9.0);
    float mid = step(abs(at.x - size.x * 0.5), 0.5) * step(0.45, fract(at.y / 16.0)) * step(46.0, at.y);
    c = mix(sea * 0.8, line, max(stripe * 0.5, mid * 0.4));
  }
  // Its edges, inked in light.
  if (v_id.w > -0.5) {
    vec2 rim = min(at, size - at) / max(px, 1e-4);
    c = mix(c, line, (1.0 - smoothstep(0.7, 1.7, min(rim.x, rim.y))) * 0.62);
  }
  float fog = 1.0 - exp(-v_far * v_far * 0.0000185);
  fog = max(fog, (1.0 - smoothstep(-40.0, 26.0, v_high)) * (1.0 - u_depth * u_depth) * 0.96);
  // The tower's too tall to lose.
  if (v_id.w > 0.5) fog *= 0.72;
  o = vec4(mix(c, sea, clamp(fog, 0.0, 1.0)), 1.0);
}`;

/** Glass and bubbles: placed in the window by hand, so no camera. */
const DRIFT_VS = `#version 300 es
layout(location=0) in vec2 a_corner; layout(location=1) in vec4 a_at; layout(location=2) in vec4 a_turn; layout(location=3) in vec4 a_tint;
uniform vec2 u_win; uniform float u_time, u_scroll;
out vec4 v_tint; out vec2 v_c; out float v_round;
void main() {
  // a_at: across, down (in windows), size, how near it is. a_turn: spin, spin, phase, whether it's a bubble.
  float near = a_at.w, rise = a_turn.w > 0.5 ? 34.0 + near * 60.0 : 7.0 + near * 12.0;
  float room = u_win.y + 320.0;
  float y = mod(a_at.y * room - u_scroll * (0.12 + near * 0.55) - u_time * rise, room) - 160.0;
  float x = a_at.x * u_win.x + sin(u_time * 0.31 + a_turn.z) * (12.0 + near * 26.0);
  vec2 c = a_corner; float glint = 0.0;
  if (a_turn.w < 0.5) {
    float p = u_time * a_turn.x + a_turn.z, q = u_time * a_turn.y + a_turn.z * 1.7;
    vec3 n = vec3(c, 0.0);
    n = vec3(n.x * cos(p), n.y, n.x * sin(p));
    n = vec3(n.x, n.y * cos(q) - n.z * sin(q), n.y * sin(q) + n.z * cos(q));
    float roll = a_turn.z * 3.0 + u_time * a_turn.x * 0.4;
    c = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * n.xy * (1.0 + n.z * 0.25);
    glint = pow(abs(sin(p + q)), 6.0);
  }
  vec2 at = vec2(x, y) + c * a_at.z;
  gl_Position = vec4(at.x / u_win.x * 2.0 - 1.0, 1.0 - at.y / u_win.y * 2.0, 0.0, 1.0);
  v_tint = vec4(mix(a_tint.rgb, vec3(1.0), glint * 0.7), min(1.0, a_tint.a + glint * 0.5)); v_c = a_corner; v_round = a_turn.w;
}`;
const DRIFT_FS = `#version 300 es
precision highp float;
in vec4 v_tint; in vec2 v_c; in float v_round; out vec4 o; uniform float u_dark;
void main() {
  float a = v_tint.a;
  if (v_round > 0.5) { float d = length(v_c), e = fwidth(d); if (d > 1.0) discard; a *= max(smoothstep(0.62 - e, 0.7, d), 0.18) * (1.0 - smoothstep(1.0 - e * 1.5, 1.0, d)); }
  vec3 c = mix(v_tint.rgb, v_tint.r > 0.8 && v_tint.g < 0.5 ? vec3(0.75, 0.05, 0.12) : v_tint.gbr * vec3(0.9, 1.0, 0.5), u_dark);
  o = vec4(c * a, a);
}`;

/** One box's visible sides, for the city's mesh: corners, faces and what's written on them. */
const pushBox = (out: number[], x: number, y: number, z: number, w: number, h: number, d: number, id: number, kind: number, turn = 0) => {
  const cos = Math.cos(turn), sin = Math.sin(turn);
  const put = (px: number, py: number, pz: number, u: number, v: number, light: number, su: number, sv: number) => out.push(x + px * cos - pz * sin, y + py, z + px * sin + pz * cos, u, v, light, su, sv, id, kind);
  const quad = (a: number[], b: number[], c: number[], e: number[], light: number, su: number, sv: number) => {
    const uv = [[0, 0], [1, 0], [1, 1], [0, 1]], p = [a, b, c, e];
    for (const k of [0, 1, 2, 0, 2, 3]) put(p[k][0], p[k][1], p[k][2], uv[k][0], uv[k][1], light, su, sv);
  };
  const X = w / 2, Z = d / 2;
  quad([-X, 0, Z], [X, 0, Z], [X, h, Z], [-X, h, Z], 0.2, w, h);
  if (x < 0 || turn) quad([X, 0, Z], [X, 0, -Z], [X, h, -Z], [X, h, Z], 0.62, d, h);
  if (x >= 0 || turn) quad([-X, 0, -Z], [-X, 0, Z], [-X, h, Z], [-X, h, -Z], 0.42, d, h);
  quad([-X, h, Z], [X, h, Z], [X, h, -Z], [-X, h, -Z], 1, w, d);
};

/** The city: blocks either side of a street that runs away from the camera, and the tower at its end. */
const buildCity = () => {
  const r = rng(31), out: number[] = [];
  for (let row = 0; row < 17; row++) {
    for (const side of [-1, 1]) {
      let x = 40 + r() * 10;
      for (let col = 0; col < 5; col++) {
        const w = 20 + r() * 16, d = 20 + r() * 10, h = 34 + r() ** 2 * 92 + col * 5;
        const z = -34 - row * 34 - r() * 8, id = Math.floor(r() * 90) + 1;
        pushBox(out, side * (x + w / 2), 0, z, w, h, d, id, 0);
        // Set back at the top, or a tank on the roof.
        if (r() < 0.5) pushBox(out, side * (x + w / 2), h, z, w * (0.4 + r() * 0.3), 5 + r() * 16, d * 0.5, id + 7, 0);
        x += w + 6 + r() * 12;
      }
    }
  }
  // Floors piled up askew, each its own size, narrowing as they go.
  for (let i = 0, y = 0; i < 26; i++) {
    const w = 78 * (1 - i / 34) * (0.72 + r() * 0.5), h = 7 + r() * 10;
    pushBox(out, (r() - 0.5) * 20, y, -430, w, h, w * 0.8, i + 3, 1, (r() - 0.5) * 0.9);
    y += h;
  }
  const street = out.length / 10;
  const S = 300, L = 640;
  for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) out.push((u - 0.5) * S, 0, 8 - v * L, u, v, 0.5, S, L, 0, -1);
  return { mesh: new Float32Array(out), count: street + 6 };
};

const GLASS: [number, number, number, number][] = [[1, 1, 1, 0.5], [0.45, 0.92, 1, 0.45], [0.2, 0.5, 1, 0.55], [0.06, 0.18, 0.95, 0.5], [0.7, 0.96, 1, 0.35], [1, 0.25, 0.5, 0.75]];
const SHARDS = 30, BUBBLES = 34;
/** Each drifting thing's three or six corners and its lot, repeated for each corner. */
const buildDrift = () => {
  const r = rng(8), out: number[] = [];
  for (let i = 0; i < SHARDS + BUBBLES; i++) {
    const bubble = i >= SHARDS, near = r() ** 1.6;
    // The glass keeps to the sides, clear of the words.
    const x = bubble ? r() : (r() < 0.5 ? r() * 0.24 : 1 - r() * 0.24);
    const size = bubble ? 3 + r() ** 3 * 13 : 14 + near * 74 * (0.5 + r() * 0.8);
    const lot = [x, r(), size, near, (r() - 0.5) * 0.9, (r() - 0.5) * 0.7, r() * 9, bubble ? 1 : 0, ...(bubble ? [0.8, 0.98, 1, 0.75] : GLASS[i % 11 === 5 ? 5 : i % 5])];
    const a = r() * 6.28, b = a + 1.1 + r() * 1.6, c = b + 1.1 + r() * 1.4;
    const corners = bubble ? [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1] : [Math.cos(a), Math.sin(a), Math.cos(b) * 0.8, Math.sin(b) * 0.8, Math.cos(c) * 0.45, Math.sin(c) * 0.45];
    for (let k = 0; k < corners.length; k += 2) out.push(corners[k], corners[k + 1], ...lot);
  }
  return { mesh: new Float32Array(out), count: out.length / 14 };
};

/** A camera at height `y`, tipped down by `pitch` and turned by `yaw`. */
const camera = (aspect: number, y: number, pitch: number, yaw: number, out: Float32Array) => {
  const f = 1 / Math.tan(0.5), near = 4, far = 720, cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
  // Rows of the view matrix: right, up, back.
  const R = [cy, 0, -sy], B = [sy * cp, sp, cy * cp], U = [B[1] * R[2] - B[2] * R[1], B[2] * R[0] - B[0] * R[2], B[0] * R[1] - B[1] * R[0]];
  const a = (far + near) / (near - far), b = (2 * far * near) / (near - far);
  for (let i = 0; i < 3; i++) { out[i * 4] = (R[i] * f) / aspect; out[i * 4 + 1] = U[i] * f; out[i * 4 + 2] = B[i] * a; out[i * 4 + 3] = -B[i]; }
  out[12] = 0; out[13] = -U[1] * y * f; out[14] = -B[1] * y * a + b; out[15] = B[1] * y;
  return out;
};

const compile = (gl: WebGL2RenderingContext, vs: string, fs: string) => {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const shader = gl.createShader(type) as WebGLShader;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  const at = new Map<string, WebGLUniformLocation | null>();
  return {
    use: () => {
      if (!at.size && !gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || gl.getAttachedShaders(program)?.map(s => gl.getShaderInfoLog(s)).join('\n') || 'The sea would not link');
      gl.useProgram(program);
    },
    u: (name: string) => { if (!at.has(name)) at.set(name, gl.getUniformLocation(program, name)); return at.get(name) ?? null; },
    gone: () => gl.deleteProgram(program),
  };
};

/** Lays out a mesh's numbers for a program: `parts` are how many go to each attribute. */
const layout = (gl: WebGL2RenderingContext, mesh: Float32Array, parts: number[]) => {
  const vao = gl.createVertexArray(), stride = parts.reduce((a, b) => a + b) * 4;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
  let offset = 0;
  parts.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, offset); offset += n * 4; });
  gl.bindVertexArray(null);
  return vao;
};

const NET_SIZE = 512;

/** The sea on a canvas; null where there's no WebGL2 (the page's own blue shows instead). */
export const makeSea = (canvas: HTMLCanvasElement, antialias: boolean) => {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias, powerPreference: 'low-power' });
  if (!gl) return null;
  const net = compile(gl, FULL_VS, NET_FS), sea = compile(gl, FULL_VS, WATER_FS), city = compile(gl, CITY_VS, CITY_FS), drift = compile(gl, DRIFT_VS, DRIFT_FS);
  const blocks = buildCity(), flotsam = buildDrift();
  const cityShape = layout(gl, blocks.mesh, [3, 3, 4]), driftShape = layout(gl, flotsam.mesh, [2, 4, 4, 4]), none = gl.createVertexArray();
  const cam = new Float32Array(16);

  const tile = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tile);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, NET_SIZE, NET_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tile, 0);
  gl.viewport(0, 0, NET_SIZE, NET_SIZE);
  gl.bindVertexArray(none);
  net.use();
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(target);
  net.gone();
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

  const shared = (p: typeof sea, v: SeaView) => {
    p.use();
    gl.uniform1f(p.u('u_depth'), v.depth);
    gl.uniform1f(p.u('u_dark'), v.dark);
    gl.uniform1f(p.u('u_time'), v.t);
  };

  return {
    draw: (v: SeaView) => {
      if (gl.isContextLost()) return;
      const W = canvas.width, H = canvas.height;
      gl.viewport(0, 0, W, H);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(none);
      shared(sea, v);
      gl.uniform2f(sea.u('u_res'), v.w, v.h);
      gl.uniform3f(sea.u('u_moon'), v.moon.x, v.moon.y, v.moon.r);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      shared(city, v);
      gl.uniform2f(city.u('u_res'), W, H);
      // Down from over the rooftops to the street, looking up a little more as it goes.
      const sunk = v.depth < 0.5 ? v.depth * 1.12 : 0.56 + (v.depth - 0.5) * 0.88;
      gl.uniformMatrix4fv(city.u('u_cam'), false, camera(v.w / v.h, 178 - sunk * 164, 0.235 - sunk * 0.255 + v.py * 0.018, v.px * 0.03, cam));
      gl.bindVertexArray(cityShape);
      gl.drawArrays(gl.TRIANGLES, 0, blocks.count);

      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      shared(drift, v);
      gl.uniform2f(drift.u('u_win'), v.w, v.h);
      gl.uniform1f(drift.u('u_scroll'), v.scroll);
      gl.bindVertexArray(driftShape);
      gl.drawArrays(gl.TRIANGLES, 0, flotsam.count);
    },
    gone: () => { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
};
