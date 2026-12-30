import { stepAliens } from './spaceAliens';
import { stepEvents } from './spaceEvents';
import { toScreen } from './space';
import { F, G, GLOW_STRIDE, OBJ_TEXELS, RAMPS, SHADES, SKY_PALETTE, SOLID_STRIDE, SpaceScene, poseBodies } from './space';
import { programsReady, startProgram } from '../shaders';
import { SurfelRuns } from '../surfelRuns';

/**
 * Draws the space scene as pixel art, in three passes (after
 * cobanov/pixelart-gaussiansplat's pixel pass):
 *
 * 1. Surfels render as hard discs at twice the art resolution. Each is lit
 *    by the sun in its vertex shader and writes a material and a ramp shade
 *    (ordered-dithered between shades), never a blended colour.
 * 2. Glows render additively into a second target, sharing the depth buffer so
 *    solid things hide what is behind them.
 * 3. A full-screen pass turns each 2x2 block into one art pixel: solid if two
 *    or more samples are, its shade chosen by vote. Edge pixels shift a shade
 *    of their own colour (lighter where lit, darker where not), never to a
 *    dark outline. Empty pixels take the sky plus glow, snapped to the sky
 *    palette with a 4x4 Bayer pattern so nebulae fall into flat bands.
 */

const SOLID_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;
layout(location=1) in vec3 a_nrm;
layout(location=2) in vec4 a_info; // radius, material, albedo, object
layout(location=3) in float a_flags;
uniform sampler2D u_obj;
uniform vec3 u_cam;
uniform vec2 u_off, u_half, u_canvas;
uniform float u_f, u_tpx, u_time, u_near, u_far;
uniform vec3 u_sun;
uniform float u_sunGain, u_frizz;
out float v_shade;
flat out float v_mat;
flat out float v_round;
flat out float v_front;
void main() {
  int o = int(a_info.w) * ${OBJ_TEXELS};
  vec4 r0 = texelFetch(u_obj, ivec2(o, 0), 0);
  vec4 r1 = texelFetch(u_obj, ivec2(o + 1, 0), 0);
  vec4 r2 = texelFetch(u_obj, ivec2(o + 2, 0), 0);
  vec4 sh = texelFetch(u_obj, ivec2(o + 3, 0), 0);
  vec4 st = texelFetch(u_obj, ivec2(o + 4, 0), 0);
  int flags = int(a_flags + 0.5);
  // Closed eyes: the body behind shows through.
  if ((flags & ${F.eye}) != 0 && st.z > 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 lp = a_pos;
  if ((flags & ${F.wobble}) != 0) {
    float h = max(0.0, -lp.y - st.y);
    lp.x += sin(u_time * 4.0 + st.w) * st.x * h + sin(u_time * 37.0 + lp.y * 0.9 + st.w * 5.0) * u_frizz * h * 0.45;
    lp.z += cos(u_time * 29.0 + lp.y * 1.3) * u_frizz * h * 0.25;
  }
  vec3 w = vec3(dot(r0.xyz, lp) + r0.w, dot(r1.xyz, lp) + r1.w, dot(r2.xyz, lp) + r2.w);
  vec3 n = normalize(vec3(dot(r0.xyz, a_nrm), dot(r1.xyz, a_nrm), dot(r2.xyz, a_nrm)));
  float d = u_cam.z - w.z;
  vec3 eye = vec3(u_cam.xy, u_cam.z);
  vec3 toEye = normalize(eye - w);
  bool twoSided = (flags & ${F.twoSided}) != 0;
  if (d < u_near || (!twoSided && (flags & ${F.star}) == 0 && dot(n, toEye) < -0.15)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float scale = u_f / d;
  vec2 s = u_half + (w.xy - u_cam.xy) * scale + u_off;
  vec2 clip = vec2(s.x / u_canvas.x * 2.0 - 1.0, 1.0 - s.y / u_canvas.y * 2.0);
  float size = 2.0 * a_info.x * scale * u_tpx;
  if ((flags & ${F.star}) != 0) {
    // Stars are exactly one art pixel, held to the art grid so they don't shimmer.
    vec2 tp = (clip * 0.5 + 0.5) * u_canvas * u_tpx;
    tp = (floor(tp / 2.0) + 0.5) * 2.0;
    clip = tp / (u_canvas * u_tpx) * 2.0 - 1.0;
    size = 2.0;
  }
  gl_Position = vec4(clip, (d - u_near) / (u_far - u_near) * 2.0 - 1.0, 1.0);
  gl_PointSize = max(size, 1.0);
  v_round = size > 3.0 ? 1.0 : 0.0;
  v_mat = a_info.y;
  // The black hole's disk: nearer than the hole, it is drawn over it rather than bent round it.
  v_front = (flags & ${F.front}) != 0 && w.z > r2.w ? 1.0 : 0.0;
  float alb = a_info.z;
  if ((flags & ${F.light}) != 0) {
    v_shade = fract(alb - u_time * 0.9) < 0.3 ? 1.0 : 0.38;
    return;
  }
  if ((flags & ${F.emissive}) != 0) {
    float tw = (flags & ${F.star}) != 0 ? sin(u_time * (1.3 + fract(float(gl_VertexID) * 0.618) * 2.5) + float(gl_VertexID)) * 0.12 : sin(u_time * 2.0 + float(gl_VertexID) * 0.37) * 0.05;
    v_shade = clamp(alb + tw, 0.0, 1.0);
    return;
  }
  // Light from the sun, leaning towards the viewer so worlds show a lit face rather than a half-moon.
  vec3 L = normalize(normalize(u_sun - w) + vec3(0.0, 0.0, 0.7));
  float lam = dot(n, L);
  if (twoSided) lam = abs(lam) * 0.85;
  lam = clamp(lam, 0.0, 1.0);
  if (sh.w > 0.0) {
    // The parent sphere's shadow: does the ray towards the sun pass through it?
    vec3 dir = normalize(u_sun - w);
    vec3 oc = w - sh.xyz;
    float b = dot(oc, dir);
    float c = dot(oc, oc) - sh.w * sh.w;
    float disc = b * b - c;
    if (disc > 0.0 && -b - sqrt(disc) > 0.0) lam *= 0.12;
  }
  v_shade = clamp(0.1 + pow(lam, 0.85) * 0.92 * u_sunGain + (alb - 0.5) * 0.45, 0.0, 1.0);
}`;

const SOLID_FS = `#version 300 es
precision highp float;
in float v_shade;
flat in float v_mat;
flat in float v_round;
flat in float v_front;
out vec4 o;
const float BAYER[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
void main() {
  if (v_round > 0.5) { vec2 q = gl_PointCoord - 0.5; if (dot(q, q) > 0.25) discard; }
  ivec2 a = ivec2(gl_FragCoord.xy) / 2 % 4;
  float b = (BAYER[a.y * 4 + a.x] + 0.5) / 16.0;
  float x = v_shade * ${SHADES - 1}.0;
  float idx = floor(x) + (fract(x) > 0.5 + (b - 0.5) * 0.35 ? 1.0 : 0.0);
  o = vec4(v_mat / 255.0, min(idx, ${SHADES - 1}.0) / 255.0, v_front, 1.0);
}`;

const GLOW_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;
layout(location=1) in vec4 a_col; // r g b, object
layout(location=2) in float a_rad;
layout(location=3) in vec3 a_info; // flags, seed, stream length
uniform sampler2D u_obj;
uniform vec3 u_cam;
uniform vec2 u_off, u_half, u_canvas;
uniform float u_f, u_tpx, u_time, u_near, u_far, u_maxPoint;
uniform float u_glowGain, u_antenna, u_aurora, u_frizz;
out vec3 v_col;
out float v_over;
void main() {
  int o = int(a_col.w) * ${OBJ_TEXELS};
  vec4 r0 = texelFetch(u_obj, ivec2(o, 0), 0);
  vec4 r1 = texelFetch(u_obj, ivec2(o + 1, 0), 0);
  vec4 r2 = texelFetch(u_obj, ivec2(o + 2, 0), 0);
  vec4 st = texelFetch(u_obj, ivec2(o + 4, 0), 0);
  int flags = int(a_info.x + 0.5);
  v_over = 0.0;
  vec3 p = a_pos;
  float k = 1.0;
  float radius = a_rad;
  bool beam = (flags & ${G.beam}) != 0;
  bool gate = (flags & ${G.gate}) != 0;
  if (beam || gate) {
    k = st.z;
    if (k < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  }
  if ((flags & ${G.arc}) != 0) {
    // Up and over the loop, from one foot to the other.
    float u = fract(u_time * (0.16 + a_info.y * 0.22) + a_info.y * 7.0);
    float ang = 3.14159 * u;
    p.x += -cos(ang) * a_info.z;
    p.y += -sin(ang) * a_info.z * 1.35;
    k *= 0.75 + 0.25 * sin(u_time * 6.0 + a_info.y * 30.0);
  }
  if ((flags & ${G.aurora}) != 0) {
    // Brightness rolling round the pole, the curtains swaying.
    float a = a_info.y * 6.28318;
    k *= u_aurora * (0.25 + 0.75 * pow(0.5 + 0.5 * sin(a * 5.0 - u_time * 0.9) * sin(a * 2.0 + u_time * 0.37), 1.5));
    p.xz += vec2(sin(u_time * 0.8 + a * 7.0), cos(u_time * 0.6 + a * 5.0)) * a_rad * 0.4;
    // Aurora light also falls over the planet's face (see the pixel pass).
    v_over = 1.0;
  }
  if ((flags & ${G.stream}) != 0) {
    if (beam) {
      // Motes rising up the beam to the saucer, the beam widening below.
      float u = 1.0 - fract(u_time * (0.35 + a_info.y * 0.3) + a_info.y * 7.0);
      p.x += u * a_info.z;
      p.yz *= 1.0 + u * 2.2;
      k *= sin(u * 3.14159);
    } else {
      // Tail particles stream out from the head, spreading and fading as they go (water, much faster).
      float u = fract(u_time * (gate ? 1.1 + a_info.y : 0.05 + a_info.y * 0.06) + a_info.y * 7.0);
      p.x += u * a_info.z;
      p.yz *= 1.0 + u * 4.0;
      radius *= 1.0 + u * 2.5;
      k *= (1.0 - u) * (1.0 - u) * smoothstep(0.0, 0.08, u);
    }
  }
  if ((flags & ${G.wobble}) != 0) {
    float h = max(0.0, -p.y - st.y);
    p.x += sin(u_time * 4.0 + st.w) * st.x * h + sin(u_time * 37.0 + p.y * 0.9 + st.w * 5.0) * u_frizz * h * 0.45;
    if (!gate) k *= u_antenna;
  } else if (!beam && !gate && (flags & ${G.arc}) == 0) {
    k *= u_glowGain;
  }
  if ((flags & ${G.flicker}) != 0) k *= 0.75 + 0.25 * sin(u_time * (2.0 + a_info.y * 3.0) + a_info.y * 40.0);
  vec3 w = vec3(dot(r0.xyz, p) + r0.w, dot(r1.xyz, p) + r1.w, dot(r2.xyz, p) + r2.w);
  float d = u_cam.z - w.z;
  if (d < u_near) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float scale = u_f / d;
  vec2 s = u_half + (w.xy - u_cam.xy) * scale + u_off;
  gl_Position = vec4(s.x / u_canvas.x * 2.0 - 1.0, 1.0 - s.y / u_canvas.y * 2.0, (d - u_near) / (u_far - u_near) * 2.0 - 1.0, 1.0);
  float size = 2.0 * radius * scale * u_tpx;
  // Past the largest point the GPU draws, keep the light it would have given.
  float big = min(size, u_maxPoint);
  gl_PointSize = max(big, 1.0);
  v_col = a_col.rgb * k * min(4.0, (size * size) / (big * big));
}`;

const GLOW_FS = `#version 300 es
precision highp float;
in vec3 v_col;
in float v_over;
out vec4 o;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * 2.0;
  float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  float a = exp(-r2 * 3.2) * (1.0 - r2);
  // Alpha carries how much of this light may fall over solid things.
  o = vec4(v_col * a, v_over * a * max(v_col.r, max(v_col.g, v_col.b)));
}`;

const POST_VS = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const POST_FS = `#version 300 es
precision highp float;
uniform sampler2D u_solid;
uniform sampler2D u_glow;
uniform sampler2D u_ramps;
uniform vec3 u_sky[${SKY_PALETTE.length}];
uniform vec3 u_ink;
uniform vec3 u_tint;
// The black hole on the canvas: centre and horizon radius, in art pixels (radius 0: none).
uniform vec3 u_bh;
out vec4 o;
const float BAYER[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);

// Solid samples of art pixel p: how many, and the winning material and shade.
int cover(ivec2 p) {
  int n = 0;
  for (int i = 0; i < 4; i++) if (texelFetch(u_solid, p * 2 + ivec2(i & 1, i >> 1), 0).a > 0.5) n++;
  return n;
}

void main() {
  // The canvas's rows run bottom-up; the targets were drawn the same way.
  ivec2 p = ivec2(gl_FragCoord.xy);
  if (u_bh.z > 0.0) {
    vec2 rel = gl_FragCoord.xy - u_bh.xy;
    float r = length(rel);
    if (r < u_bh.z * 9.0) {
      bool front = false;
      for (int i = 0; i < 4; i++) { vec4 q = texelFetch(u_solid, p * 2 + ivec2(i & 1, i >> 1), 0); if (q.a > 0.5 && q.b > 0.5) front = true; }
      if (!front) {
        if (r < u_bh.z) { o = vec4(0.0, 0.0, 0.0, 1.0); return; }
        // Light from behind bends round the hole: what is just outside its edge came from right behind it.
        float rs = r - u_bh.z * u_bh.z * 1.15 / r;
        vec2 src = u_bh.xy + rel / r * rs;
        p = ivec2(floor(src));
        // A thin bright ring where the light skims the horizon.
        if (r < u_bh.z * 1.18) { o = vec4(1.0, 0.86, 0.62, 1.0); return; }
      }
    }
  }
  vec4 s[4];
  int n = 0;
  for (int i = 0; i < 4; i++) { s[i] = texelFetch(u_solid, p * 2 + ivec2(i & 1, i >> 1), 0); if (s[i].a > 0.5) n++; }
  if (n >= 2) {
    // Vote: the material and shade most samples chose.
    int best = 0, bestVotes = 0;
    for (int i = 0; i < 4; i++) {
      if (s[i].a < 0.5) continue;
      int v = 0;
      for (int j = 0; j < 4; j++) if (s[j].a > 0.5 && abs(s[j].r - s[i].r) < 0.002 && abs(s[j].g - s[i].g) < 0.002) v++;
      if (v > bestVotes) { bestVotes = v; best = i; }
    }
    int mat = int(s[best].r * 255.0 + 0.5);
    int shade = int(s[best].g * 255.0 + 0.5);
    // Edges keep their own colour, a step lighter on the lit side and a step darker on the other.
    int open = 0;
    if (cover(p + ivec2(1, 0)) < 2) open++;
    if (cover(p - ivec2(1, 0)) < 2) open++;
    if (cover(p + ivec2(0, 1)) < 2) open++;
    if (cover(p - ivec2(0, 1)) < 2) open++;
    if (open > 0 && open < 4 && mat != 12) shade = shade >= 3 ? min(shade + 1, ${SHADES - 1}) : max(shade - 1, 0);
    vec3 col = texelFetch(u_ramps, ivec2(shade, mat), 0).rgb;
    // Light that falls over solids (the aurora): dithered in as its own sky colour.
    vec4 ov = vec4(0.0);
    for (int i = 0; i < 4; i++) ov += texelFetch(u_glow, p * 2 + ivec2(i & 1, i >> 1), 0);
    ov *= 0.25;
    if (ov.a > 0.02) {
      vec3 oc = ov.rgb / max(ov.a, 1e-3) * 0.75;
      float best = 1e9;
      vec3 pick = oc;
      for (int i = 0; i < ${SKY_PALETTE.length}; i++) { vec3 e = u_sky[i] - oc; float dd = dot(e, e); if (dd < best) { best = dd; pick = u_sky[i]; } }
      ivec2 ab = p % 4;
      if (clamp(ov.a * 2.0, 0.0, 0.55) > (BAYER[ab.y * 4 + ab.x] + 0.5) / 16.0) col = pick;
    }
    o = vec4(col, 1.0);
    return;
  }
  vec3 g = vec3(0.0);
  for (int i = 0; i < 4; i++) g += texelFetch(u_glow, p * 2 + ivec2(i & 1, i >> 1), 0).rgb;
  vec3 c = u_ink + g * 0.25 + u_tint;
  // Nearest two sky colours, and a Bayer choice between them.
  float d1 = 1e9, d2 = 1e9;
  vec3 c1 = u_ink, c2 = u_ink;
  for (int i = 0; i < ${SKY_PALETTE.length}; i++) {
    vec3 e = (u_sky[i] - c) * vec3(0.8, 1.0, 0.6);
    float dd = dot(e, e);
    if (dd < d1) { d2 = d1; c2 = c1; d1 = dd; c1 = u_sky[i]; }
    else if (dd < d2) { d2 = dd; c2 = u_sky[i]; }
  }
  ivec2 a = p % 4;
  float b = (BAYER[a.y * 4 + a.x] + 0.5) / 16.0;
  float t = sqrt(d1) / (sqrt(d1) + sqrt(d2) + 1e-6);
  o = vec4(t > b ? c2 : c1, 1.0);
}`;

const hex = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

export interface SpaceFrame {
  /** Viewport size in CSS pixels. */
  viewW: number;
  viewH: number;
  /** Page scroll, already snapped to whole art pixels. */
  scrollY: number;
  /** Camera offset for parallax, CSS pixels. */
  offX: number;
  offY: number;
  /** Seconds, and the step since the last frame (0 when motion is reduced). */
  time: number;
  dt: number;
  /** The cursor in the window, if there is one. */
  pointer: { x: number; y: number } | null;
}

export class SpaceView {
  private gl: WebGL2RenderingContext;
  private solidProg: WebGLProgram;
  private glowProg: WebGLProgram;
  private postProg: WebGLProgram;
  private solids: { vao: WebGLVertexArrayObject; runs: SurfelRuns }[] = [];
  private glowVao: WebGLVertexArrayObject | null = null;
  private buffers: WebGLBuffer[] = [];
  private objTex: WebGLTexture;
  private rampTex: WebGLTexture;
  private solidTex: WebGLTexture | null = null;
  private glowTex: WebGLTexture | null = null;
  private depth: WebGLRenderbuffer | null = null;
  private solidFbo: WebGLFramebuffer | null = null;
  private glowFbo: WebGLFramebuffer | null = null;
  /** The scene being drawn, for the debug tools. */
  scene: SpaceScene | null = null;
  private pose = new Float32Array(0);
  private artW = 0;
  private artH = 0;
  private floatGlow: boolean;
  private maxPoint: number;
  private isReady = false;
  private uniforms = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();

  constructor(private canvas: HTMLCanvasElement | OffscreenCanvas, public pixel: number) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, premultipliedAlpha: false, powerPreference: 'high-performance' }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;
    this.floatGlow = !!gl.getExtension('EXT_color_buffer_float');
    this.maxPoint = (gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array)[1] || 64;
    this.solidProg = startProgram(gl, SOLID_VS, SOLID_FS);
    this.glowProg = startProgram(gl, GLOW_VS, GLOW_FS);
    this.postProg = startProgram(gl, POST_VS, POST_FS);

    this.objTex = gl.createTexture()!;
    this.rampTex = gl.createTexture()!;
    const ramps = new Uint8Array(SHADES * RAMPS.length * 4);
    RAMPS.forEach((ramp, m) => ramp.forEach((c, s) => { const [r, g, b] = hex(c); ramps.set([r, g, b, 255], (m * SHADES + s) * 4); }));
    gl.bindTexture(gl.TEXTURE_2D, this.rampTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, SHADES, RAMPS.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, ramps);
    this.nearest();
  }

  /** Whether it can draw yet; throws if its shaders won't compile. */
  ready() {
    if (this.isReady) return true;
    const gl = this.gl;
    if (!programsReady(gl, [this.solidProg, this.glowProg, this.postProg])) return false;
    gl.useProgram(this.postProg);
    gl.uniform3fv(this.u(this.postProg, 'u_sky'), new Float32Array(SKY_PALETTE.flatMap(c => hex(c).map(v => v / 255))));
    gl.uniform3fv(this.u(this.postProg, 'u_ink'), hex(SKY_PALETTE[0]).map(v => v / 255));
    gl.uniform1i(this.u(this.postProg, 'u_solid'), 0);
    gl.uniform1i(this.u(this.postProg, 'u_glow'), 1);
    gl.uniform1i(this.u(this.postProg, 'u_ramps'), 2);
    this.isReady = true;
    return true;
  }

  private u(prog: WebGLProgram, name: string) {
    let m = this.uniforms.get(prog);
    if (!m) { m = new Map(); this.uniforms.set(prog, m); }
    if (!m.has(name)) m.set(name, this.gl.getUniformLocation(prog, name));
    return m.get(name)!;
  }

  private nearest() {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /** Uploads a newly built scene. */
  setScene(scene: SpaceScene) {
    const gl = this.gl;
    for (const b of this.buffers) gl.deleteBuffer(b);
    for (const { vao } of this.solids) gl.deleteVertexArray(vao);
    if (this.glowVao) gl.deleteVertexArray(this.glowVao);
    this.buffers = [];
    this.solids = [];
    this.scene = scene;
    this.pose = new Float32Array(scene.bodies.length * OBJ_TEXELS * 4);
    this.addSolid(scene.solid);
    // Glow: x y z | radius | r g b object | flags seed length
    this.glowVao = this.upload(scene.glow, GLOW_STRIDE, [[0, 3, 0], [1, 4, 4], [2, 1, 3], [3, 3, 8]]);
  }

  /** Adds more of the scene's surfels to it: the ones for further down the page come after the first screen's. */
  addSolid(data: Float32Array) {
    if (!data.length) return;
    this.solids.push({ vao: this.upload(data, SOLID_STRIDE, [[0, 3, 0], [1, 3, 3], [2, 4, 6], [3, 1, 10]]), runs: new SurfelRuns(data, F.wobble) });
  }

  private upload(data: Float32Array, stride: number, layout: [number, number, number][]) {
    const gl = this.gl;
    const v = gl.createVertexArray()!;
    gl.bindVertexArray(v);
    const buf = gl.createBuffer()!;
    this.buffers.push(buf);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (const [loc, size, offset] of layout) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, offset * 4);
    }
    gl.bindVertexArray(null);
    return v;
  }

  /** Sizes the canvas and the targets for a viewport; returns the canvas size in art pixels. */
  resize(viewW: number, viewH: number, pixel = this.pixel) {
    this.pixel = pixel;
    const w = Math.ceil(viewW / pixel);
    const h = Math.ceil(viewH / pixel) + 1;
    if (w === this.artW && h === this.artH) return { w, h };
    this.artW = w;
    this.artH = h;
    this.canvas.width = w;
    this.canvas.height = h;
    const gl = this.gl;
    for (const t of [this.solidTex, this.glowTex]) if (t) gl.deleteTexture(t);
    if (this.depth) gl.deleteRenderbuffer(this.depth);
    for (const fb of [this.solidFbo, this.glowFbo]) if (fb) gl.deleteFramebuffer(fb);
    const tex = (internal: number, format: number, type: number) => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, w * 2, h * 2, 0, format, type, null);
      this.nearest();
      return t;
    };
    this.solidTex = tex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    this.glowTex = this.floatGlow ? tex(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT) : tex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    this.depth = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w * 2, h * 2);
    const fbo = (t: WebGLTexture) => {
      const fb = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
      return fb;
    };
    this.solidFbo = fbo(this.solidTex);
    this.glowFbo = fbo(this.glowTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { w, h };
  }

  draw(fr: SpaceFrame) {
    const gl = this.gl;
    const scene = this.scene;
    if (!scene || !this.solidFbo || !this.glowFbo) return;
    stepEvents(scene, fr.dt, fr);
    stepAliens(scene, fr.time, fr.dt, fr, fr.pointer);
    const light = scene.events.light;
    poseBodies(scene, fr.time, this.pose);
    gl.bindTexture(gl.TEXTURE_2D, this.objTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, scene.bodies.length * OBJ_TEXELS, 1, 0, gl.RGBA, gl.FLOAT, this.pose);
    this.nearest();

    const f = scene.focal;
    const eye = { x: fr.viewW / 2 + fr.offX, y: fr.scrollY + fr.viewH / 2 + fr.offY, f, offX: fr.offX, offY: fr.offY, viewW: this.artW * this.pixel, viewH: this.artH * this.pixel };
    const camera = (prog: WebGLProgram) => {
      gl.useProgram(prog);
      gl.uniform3f(this.u(prog, 'u_cam'), fr.viewW / 2 + fr.offX, fr.scrollY + fr.viewH / 2 + fr.offY, f);
      gl.uniform2f(this.u(prog, 'u_off'), fr.offX, fr.offY);
      gl.uniform2f(this.u(prog, 'u_half'), fr.viewW / 2, fr.viewH / 2);
      gl.uniform2f(this.u(prog, 'u_canvas'), this.artW * this.pixel, this.artH * this.pixel);
      gl.uniform1f(this.u(prog, 'u_f'), f);
      gl.uniform1f(this.u(prog, 'u_tpx'), 2 / this.pixel);
      gl.uniform1f(this.u(prog, 'u_time'), fr.time);
      gl.uniform1f(this.u(prog, 'u_near'), 20);
      gl.uniform1f(this.u(prog, 'u_far'), f * 12);
      gl.uniform1i(this.u(prog, 'u_obj'), 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.objTex);
    };

    gl.viewport(0, 0, this.artW * 2, this.artH * 2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.solidFbo);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    camera(this.solidProg);
    gl.uniform3f(this.u(this.solidProg, 'u_sun'), scene.sun[0], scene.sun[1], scene.sun[2]);
    gl.uniform1f(this.u(this.solidProg, 'u_sunGain'), light.sun);
    gl.uniform1f(this.u(this.solidProg, 'u_frizz'), light.frizz);
    for (const { vao, runs } of this.solids) {
      gl.bindVertexArray(vao);
      runs.draw(gl, this.pose, eye);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.glowFbo);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.depthMask(false);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    camera(this.glowProg);
    gl.uniform1f(this.u(this.glowProg, 'u_maxPoint'), this.maxPoint);
    gl.uniform1f(this.u(this.glowProg, 'u_glowGain'), light.glow);
    gl.uniform1f(this.u(this.glowProg, 'u_antenna'), light.antenna);
    gl.uniform1f(this.u(this.glowProg, 'u_aurora'), light.aurora);
    gl.uniform1f(this.u(this.glowProg, 'u_frizz'), light.frizz);
    gl.bindVertexArray(this.glowVao);
    gl.drawArrays(gl.POINTS, 0, scene.glowCount);

    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.artW, this.artH);
    gl.useProgram(this.postProg);
    gl.uniform3f(this.u(this.postProg, 'u_tint'), 0.05 * light.warm, 0.018 * light.warm, 0);
    const bh = scene.blackHole;
    const bc = bh && scene.centres?.[bh.body];
    if (bh && bc) {
      const [sx, sy] = toScreen(scene, fr, bc);
      const r = (bh.r * scene.focal) / (scene.focal - bc[2]) / this.pixel;
      gl.uniform3f(this.u(this.postProg, 'u_bh'), sx / this.pixel, this.artH - sy / this.pixel, r);
    } else gl.uniform3f(this.u(this.postProg, 'u_bh'), 0, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.solidTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.glowTex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.rampTex);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  }

  /** Frees the GPU resources. The context itself stays, so a remount on the same canvas can use it again. */
  dispose() {
    const gl = this.gl;
    for (const b of this.buffers) gl.deleteBuffer(b);
    for (const v of [...this.solids.map(s => s.vao), this.glowVao]) if (v) gl.deleteVertexArray(v);
    for (const t of [this.solidTex, this.glowTex, this.objTex, this.rampTex]) if (t) gl.deleteTexture(t);
    for (const fb of [this.solidFbo, this.glowFbo]) if (fb) gl.deleteFramebuffer(fb);
    if (this.depth) gl.deleteRenderbuffer(this.depth);
    for (const p of [this.solidProg, this.glowProg, this.postProg]) gl.deleteProgram(p);
    this.buffers = [];
    this.scene = null;
  }
}
