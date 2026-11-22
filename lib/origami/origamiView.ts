import { stepLife } from './origamiLife';
import { BACK, F, OBJ_TEXELS, OrigamiScene, RAMPS, SHADES, SOLID_STRIDE, TEX_W, WATER, hexRgb } from './origami';

/**
 * Draws the origami world as pixel art, in two passes (after the space and sky
 * views; see the pixel-3d skill):
 * 1. every paper facet's surfels as hard discs at twice the art resolution,
 *    writing a material and a ramp shade. A facet is flat, so its surfels share
 *    one normal and one shade: each face of the paper takes a single colour
 *    and catches the light on its own. Paper is two-sided: from behind, a facet
 *    shows its paper's back (cream).
 * 2. one fragment per art pixel: if most of the 2x2 block is paper, the
 *    material and shade most of it chose, edges a step lighter or darker in
 *    their own ramp; otherwise the water, painted here: a sheet of folded blue
 *    paper in a slowly shifting triangle tessellation, each triangle one shade,
 *    with crisp shadows under whatever flies and rings where things land.
 * The art pixel is small here (3 CSS px), so the pixel look is a light touch.
 */

const SOLID_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;
layout(location=1) in vec3 a_nrm;
layout(location=2) in vec4 a_info; // radius, material (front + back * ${BACK}), albedo, object
layout(location=3) in float a_flags;
uniform sampler2D u_obj;
uniform vec3 u_cam;
uniform vec2 u_off, u_half, u_canvas;
uniform float u_f, u_tpx, u_near, u_far;
uniform vec3 u_light;
out float v_shade;
flat out float v_mat;
flat out float v_round;
ivec2 tx(int i) { return ivec2(i % ${TEX_W}, i / ${TEX_W}); }
void main() {
  int o = int(a_info.w) * ${OBJ_TEXELS};
  vec4 r0 = texelFetch(u_obj, tx(o), 0);
  vec4 r1 = texelFetch(u_obj, tx(o + 1), 0);
  vec4 r2 = texelFetch(u_obj, tx(o + 2), 0);
  int flags = int(a_flags + 0.5);
  vec3 w = vec3(dot(r0.xyz, a_pos) + r0.w, dot(r1.xyz, a_pos) + r1.w, dot(r2.xyz, a_pos) + r2.w);
  // Normals through the cofactor matrix: right for any linear map, sheared or stretched.
  vec3 c0 = vec3(r0.x, r1.x, r2.x), c1 = vec3(r0.y, r1.y, r2.y), c2 = vec3(r0.z, r1.z, r2.z);
  vec3 nn = a_nrm.x * cross(c1, c2) + a_nrm.y * cross(c2, c0) + a_nrm.z * cross(c0, c1);
  float det = dot(c0, cross(c1, c2));
  float d = u_cam.z - w.z;
  if (d < u_near || dot(nn, nn) < 1e-12) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 n = normalize(nn) * sign(det);
  vec3 toEye = normalize(u_cam - w);
  float m = a_info.y;
  float front = mod(m, ${BACK}.0), back = floor(m / ${BACK}.0);
  v_mat = front;
  if (dot(n, toEye) < 0.0) {
    if ((flags & ${F.twoSided}) == 0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    n = -n;
    v_mat = back;
  }
  float scale = u_f / d;
  vec2 s = u_half + (w.xy - u_cam.xy) * scale + u_off;
  vec2 clip = vec2(s.x / u_canvas.x * 2.0 - 1.0, 1.0 - s.y / u_canvas.y * 2.0);
  float size = 2.0 * a_info.x * scale * u_tpx;
  gl_Position = vec4(clip, (d - u_near) / (u_far - u_near) * 2.0 - 1.0, 1.0);
  gl_PointSize = max(size, 1.0);
  v_round = size > 3.0 ? 1.0 : 0.0;
  // Paper under a lamp: a strong key light, a soft fill, so every face sits at its own shade.
  float lam = max(dot(n, u_light), 0.0);
  float fill = max(dot(n, normalize(vec3(0.6, 0.3, 0.75))), 0.0) * 0.18;
  v_shade = clamp(0.1 + lam * 0.82 + fill + (a_info.z - 0.5) * 0.5, 0.0, 1.0);
}`;

const SOLID_FS = `#version 300 es
precision highp float;
in float v_shade;
flat in float v_mat;
flat in float v_round;
out vec4 o;
void main() {
  if (v_round > 0.5) { vec2 q = gl_PointCoord - 0.5; if (dot(q, q) > 0.25) discard; }
  // No dither: a flat face is one clean colour.
  float idx = floor(v_shade * ${SHADES - 1}.0 + 0.5);
  o = vec4(v_mat / 255.0, idx / 255.0, 0.0, 1.0);
}`;

const POST_VS = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const POST_FS = `#version 300 es
precision highp float;
uniform sampler2D u_solid;
uniform sampler2D u_ramps;
uniform vec3 u_water[${WATER.length}];
uniform float u_artH, u_pixel, u_scroll, u_time, u_pageH;
uniform vec3 u_light;
uniform vec4 u_shadow[32];
uniform int u_shadowN;
uniform vec4 u_ring[32];
uniform int u_ringN;
// A breeze sweeping across: its front's x, which way it goes, whether it's blowing, and how wide the ruffle behind it is.
uniform vec4 u_gust;
out vec4 o;

int cover(ivec2 p) {
  int n = 0;
  for (int i = 0; i < 4; i++) if (texelFetch(u_solid, p * 2 + ivec2(i & 1, i >> 1), 0).a > 0.5) n++;
  return n;
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// The water's tessellation: triangles this many CSS px across, each tipped a little, holding still
// (a triangle that tilts in time pops from shade to shade, which flickers).
const float L = 46.0;
vec3 corner(vec2 v) {
  float h = sin(v.x * 0.9 + v.y * 0.35 + hash(v) * 5.0) * 0.6
          + sin(v.y * 1.25 - v.x * 0.45) * 0.4;
  return vec3(L * (v.x + 0.5 * v.y), L * 0.8660254 * v.y, h * L * 0.2);
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 s[4];
  int n = 0;
  for (int i = 0; i < 4; i++) { s[i] = texelFetch(u_solid, p * 2 + ivec2(i & 1, i >> 1), 0); if (s[i].a > 0.5) n++; }
  if (n >= 2) {
    int best = 0, bestVotes = 0;
    for (int i = 0; i < 4; i++) {
      if (s[i].a < 0.5) continue;
      int v = 0;
      for (int j = 0; j < 4; j++) if (s[j].a > 0.5 && abs(s[j].r - s[i].r) < 0.002 && abs(s[j].g - s[i].g) < 0.002) v++;
      if (v > bestVotes) { bestVotes = v; best = i; }
    }
    int mat = int(s[best].r * 255.0 + 0.5);
    int shade = int(s[best].g * 255.0 + 0.5);
    // Edges keep their own colour, a step lighter where lit and a step darker where not.
    int open = 0;
    if (cover(p + ivec2(1, 0)) < 2) open++;
    if (cover(p - ivec2(1, 0)) < 2) open++;
    if (cover(p + ivec2(0, 1)) < 2) open++;
    if (cover(p - ivec2(0, 1)) < 2) open++;
    if (open > 0 && open < 4) shade = shade >= ${SHADES / 2} ? min(shade + 1, ${SHADES - 1}) : max(shade - 1, 0);
    o = vec4(texelFetch(u_ramps, ivec2(shade, mat), 0).rgb, 1.0);
    return;
  }
  // The water at this pixel: z = 0 scrolls with the page, so its point is the window point plus the scroll.
  vec2 w = vec2((gl_FragCoord.x) * u_pixel, (u_artH - gl_FragCoord.y) * u_pixel + u_scroll);
  float b = w.y / (L * 0.8660254);
  float a = w.x / L - 0.5 * b;
  vec2 cell = floor(vec2(a, b));
  vec2 fr = vec2(a, b) - cell;
  bool up = fr.x + fr.y < 1.0;
  vec2 v0 = up ? cell : cell + 1.0, v1 = cell + vec2(1.0, 0.0), v2 = cell + vec2(0.0, 1.0);
  vec3 P0 = corner(v0), P1 = corner(v1), P2 = corner(v2);
  vec3 nrm = normalize(cross(P1 - P0, P2 - P0));
  if (nrm.z < 0.0) nrm = -nrm;
  float lit = dot(nrm, u_light);
  // Deeper down the page, the water darkens a shade or so; whole triangles change, never pixels.
  float cy = (P0.y + P1.y + P2.y) / 3.0;
  float shade = (lit - 0.8) * 7.0 + 4.3 - 1.4 * clamp(cy / max(u_pageH, 1.0), 0.0, 1.0);
  float id = hash(cell * 2.0 + (up ? 0.0 : 1.0) + 0.5);
  shade += (id - 0.5) * 0.3;
  int idx = int(floor(shade + 0.5));
  // Behind a breeze's front the paper ruffles: triangles lift a shade, thinning out further back.
  if (u_gust.z > 0.0) {
    float back = (u_gust.x - (P0.x + P1.x + P2.x) / 3.0) * u_gust.y;
    if (back > 0.0 && back < u_gust.w && hash(cell * 1.7 + (up ? 3.1 : 0.0)) < (1.0 - back / u_gust.w) * 0.85) idx += 1;
  }
  // Shadows of things above the water, and rings where things land.
  for (int i = 0; i < 32; i++) {
    if (i >= u_shadowN) break;
    vec2 q = (w - u_shadow[i].xy) / u_shadow[i].zw;
    if (dot(q, q) < 1.0) { idx -= 2; break; }
  }
  for (int i = 0; i < 32; i++) {
    if (i >= u_ringN) break;
    float r = length((w - u_ring[i].xy) * vec2(1.0, 1.25));
    float width = u_pixel * (0.6 + u_ring[i].w * 0.8);
    if (abs(r - u_ring[i].z) < width) { idx += u_ring[i].w > 0.35 ? 2 : 1; break; }
  }
  idx = clamp(idx, 0, ${WATER.length - 1});
  o = vec4(u_water[idx], 1.0);
}`;

/** Where the light comes from: the upper left and well in front, so tops are lit and every side turns its own shade. */
const LIGHT = (() => { const v = [-0.5, -0.32, 0.8]; const l = Math.hypot(...v); return v.map(c => c / l); })();

const compile = (gl: WebGL2RenderingContext, vs: string, fs: string) => {
  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader');
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link');
  return prog;
};

export interface OrigamiFrame {
  viewW: number;
  viewH: number;
  /** Page scroll, already snapped to whole art pixels. */
  scrollY: number;
  offX: number;
  offY: number;
  time: number;
  dt: number;
  pointer: { x: number; y: number } | null;
}

export class OrigamiView {
  private gl: WebGL2RenderingContext;
  private solidProg: WebGLProgram;
  private postProg: WebGLProgram;
  private solidVao: WebGLVertexArrayObject | null = null;
  private buffers: WebGLBuffer[] = [];
  private objTex: WebGLTexture;
  private rampTex: WebGLTexture;
  private solidTex: WebGLTexture | null = null;
  private depth: WebGLRenderbuffer | null = null;
  private solidFbo: WebGLFramebuffer | null = null;
  scene: OrigamiScene | null = null;
  private artW = 0;
  private artH = 0;
  private uniforms = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();

  constructor(private canvas: HTMLCanvasElement | OffscreenCanvas, public pixel: number) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, premultipliedAlpha: false, powerPreference: 'high-performance' }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;
    this.solidProg = compile(gl, SOLID_VS, SOLID_FS);
    this.postProg = compile(gl, POST_VS, POST_FS);

    this.objTex = gl.createTexture()!;
    this.rampTex = gl.createTexture()!;
    const ramps = new Uint8Array(SHADES * RAMPS.length * 4);
    RAMPS.forEach((ramp, m) => ramp.forEach((c, s) => { const [r, g, b] = hexRgb(c).map(v => Math.round(v * 255)); ramps.set([r, g, b, 255], (m * SHADES + s) * 4); }));
    gl.bindTexture(gl.TEXTURE_2D, this.rampTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, SHADES, RAMPS.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, ramps);
    this.nearest();

    gl.useProgram(this.postProg);
    gl.uniform3fv(this.u(this.postProg, 'u_water'), new Float32Array(WATER.flatMap(hexRgb)));
    gl.uniform1i(this.u(this.postProg, 'u_solid'), 0);
    gl.uniform1i(this.u(this.postProg, 'u_ramps'), 2);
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

  setScene(scene: OrigamiScene) {
    const gl = this.gl;
    for (const b of this.buffers) gl.deleteBuffer(b);
    if (this.solidVao) gl.deleteVertexArray(this.solidVao);
    this.buffers = [];
    this.scene = scene;
    const v = gl.createVertexArray()!;
    gl.bindVertexArray(v);
    const buf = gl.createBuffer()!;
    this.buffers.push(buf);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, scene.solid, gl.STATIC_DRAW);
    for (const [loc, size, offset] of [[0, 3, 0], [1, 3, 3], [2, 4, 6], [3, 1, 10]] as const) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, SOLID_STRIDE * 4, offset * 4);
    }
    gl.bindVertexArray(null);
    this.solidVao = v;
  }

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
    if (this.solidTex) gl.deleteTexture(this.solidTex);
    if (this.depth) gl.deleteRenderbuffer(this.depth);
    if (this.solidFbo) gl.deleteFramebuffer(this.solidFbo);
    this.solidTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.solidTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w * 2, h * 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.nearest();
    this.depth = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w * 2, h * 2);
    this.solidFbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.solidFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.solidTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { w, h };
  }

  draw(fr: OrigamiFrame) {
    const gl = this.gl;
    const scene = this.scene;
    if (!scene || !this.solidFbo) return;
    const cam = { viewW: fr.viewW, viewH: fr.viewH, scrollY: fr.scrollY, offX: fr.offX, offY: fr.offY };
    stepLife(scene, fr.dt, cam, fr.pointer);
    gl.bindTexture(gl.TEXTURE_2D, this.objTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, TEX_W, scene.pose.length / 4 / TEX_W, 0, gl.RGBA, gl.FLOAT, scene.pose);
    this.nearest();

    const f = scene.focal;
    gl.viewport(0, 0, this.artW * 2, this.artH * 2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.solidFbo);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const prog = this.solidProg;
    gl.useProgram(prog);
    gl.uniform3f(this.u(prog, 'u_cam'), fr.viewW / 2 + fr.offX, fr.scrollY + fr.viewH / 2 + fr.offY, f);
    gl.uniform2f(this.u(prog, 'u_off'), fr.offX, fr.offY);
    gl.uniform2f(this.u(prog, 'u_half'), fr.viewW / 2, fr.viewH / 2);
    gl.uniform2f(this.u(prog, 'u_canvas'), this.artW * this.pixel, this.artH * this.pixel);
    gl.uniform1f(this.u(prog, 'u_f'), f);
    gl.uniform1f(this.u(prog, 'u_tpx'), 2 / this.pixel);
    gl.uniform1f(this.u(prog, 'u_near'), 20);
    gl.uniform1f(this.u(prog, 'u_far'), f * 12);
    gl.uniform3fv(this.u(prog, 'u_light'), LIGHT);
    gl.uniform1i(this.u(prog, 'u_obj'), 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.objTex);
    gl.bindVertexArray(this.solidVao);
    gl.drawArrays(gl.POINTS, 0, scene.solidCount);
    gl.bindVertexArray(null);

    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.artW, this.artH);
    const post = this.postProg;
    gl.useProgram(post);
    gl.uniform1f(this.u(post, 'u_artH'), this.artH);
    gl.uniform1f(this.u(post, 'u_pixel'), this.pixel);
    gl.uniform1f(this.u(post, 'u_scroll'), fr.scrollY);
    gl.uniform1f(this.u(post, 'u_time'), fr.time);
    gl.uniform1f(this.u(post, 'u_pageH'), scene.pageH);
    gl.uniform3fv(this.u(post, 'u_light'), LIGHT);
    const life = scene.life;
    gl.uniform4fv(this.u(post, 'u_shadow'), life.shadows);
    gl.uniform1i(this.u(post, 'u_shadowN'), life.shadowN);
    gl.uniform4fv(this.u(post, 'u_ring'), life.rings);
    gl.uniform1i(this.u(post, 'u_ringN'), life.ringN);
    const b = life.breeze;
    gl.uniform4f(this.u(post, 'u_gust'), b.front, b.dir, b.t >= 0 ? 1 : 0, 260);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.solidTex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.rampTex);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  }

  dispose() {
    const gl = this.gl;
    for (const b of this.buffers) gl.deleteBuffer(b);
    if (this.solidVao) gl.deleteVertexArray(this.solidVao);
    for (const t of [this.solidTex, this.objTex, this.rampTex]) if (t) gl.deleteTexture(t);
    if (this.solidFbo) gl.deleteFramebuffer(this.solidFbo);
    if (this.depth) gl.deleteRenderbuffer(this.depth);
    for (const p of [this.solidProg, this.postProg]) gl.deleteProgram(p);
    this.buffers = [];
    this.scene = null;
  }
}
