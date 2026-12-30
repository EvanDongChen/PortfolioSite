/**
 * A picture broken like glass: it cracks from where it's struck, the pieces
 * burst out and swirl, turning over as they go, and what they come back
 * together as is the next picture. Drawn in WebGL over the picture itself, only
 * while it's happening.
 */

/** How much bigger than the pane the canvas is, each way, so the pieces have room to fly. */
export const ROOM = { x: 1.1, y: 1.2 };
const LASTS_MS = 1250;

type Point = [number, number];

/** What's left of a polygon inside the pane. */
const clip = (poly: Point[], a: number): Point[] => {
  const sides: ((p: Point) => number)[] = [p => p[0] + a, p => a - p[0], p => p[1] + 1, p => 1 - p[1]];
  return sides.reduce<Point[]>((left, side) => left.flatMap((p, i) => {
    const q = left[(i + 1) % left.length], dp = side(p), dq = side(q), out: Point[] = [];
    if (dp >= 0) out.push(p);
    if (dp >= 0 !== dq >= 0) { const k = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); }
    return out;
  }), poly);
};

/** Cracks running out from the blow and rings round it, as pieces of a pane `a` by 1 (halves); seven numbers a corner. */
const fracture = (a: number, struck: Point) => {
  const out: number[] = [], spokes = 15;
  const angles = Array.from({ length: spokes }, (_, i) => ((i + Math.random() * 0.75) / spokes) * Math.PI * 2);
  const rings = [0, 0.16, 0.38, 0.68, 1.06, 1.55, 2.3, 3.6].map(r => r * (0.55 + a * 0.35));
  const at = angles.map(t => rings.map((r, k) => { const wobble = k ? 1 + (Math.random() - 0.5) * 0.3 : 1; return [struck[0] + Math.cos(t) * r * wobble, struck[1] + Math.sin(t) * r * wobble] as Point; }));
  const add = (poly: Point[]) => {
    const piece = clip(poly, a);
    if (piece.length < 3) return;
    const cx = piece.reduce((s, p) => s + p[0], 0) / piece.length, cy = piece.reduce((s, p) => s + p[1], 0) / piece.length;
    const lot = [cx, cy, Math.random(), Math.random()];
    piece.forEach((p, i) => { const q = piece[(i + 1) % piece.length]; out.push(p[0], p[1], 0, ...lot, q[0], q[1], 0, ...lot, cx, cy, 1, ...lot); });
  };
  for (let i = 0; i < spokes; i++) {
    const one = at[i], two = at[(i + 1) % spokes];
    for (let k = 0; k + 1 < rings.length; k++) {
      const quad = [one[k], one[k + 1], two[k + 1], two[k]];
      // Some split again, corner to corner.
      if (k > 0 && Math.random() < 0.55) { add([quad[0], quad[1], quad[2]]); add([quad[0], quad[2], quad[3]]); } else add(k ? quad : quad.slice(0, 3));
    }
  }
  return new Float32Array(out);
};

const VS = `#version 300 es
layout(location=0) in vec3 a_at; layout(location=1) in vec4 a_lot;
uniform vec2 u_pane, u_hit; uniform float u_out, u_back, u_swirl;
out vec2 v_uv; out float v_in, v_face, v_new, v_k, v_glint;
void main() {
  vec2 c = a_lot.xy, away = c - u_hit; float far = length(away) / (u_pane.x + 1.0);
  // The nearest to the blow go first, and the last home are the furthest out.
  float o = 1.0 - pow(1.0 - clamp((u_out - far * 0.16) / 0.84, 0.0, 1.0), 3.2);
  float b = clamp((u_back - (far * 0.5 + a_lot.z * 0.2) * 0.42) / 0.7, 0.0, 1.0); b = b * b * (3.0 - 2.0 * b);
  float k = o * (1.0 - b);
  float turn = (o * 0.5 + b * 0.5) * 6.28318 * (a_lot.w > 0.72 ? 2.0 : 1.0);
  float ax = a_lot.z * 6.28318; vec2 axis = vec2(cos(ax), sin(ax));
  vec2 p = a_at.xy - c;
  // Turned over about a line through its middle.
  float along = dot(p, axis); vec2 over = p - axis * along; float s = sin(turn), z = length(over) * s * sign(dot(over, vec2(-axis.y, axis.x)));
  p = axis * along + over * cos(turn);
  vec2 dir = away / max(length(away), 0.05);
  vec2 to = c + dir * k * (0.45 + a_lot.w * 1.0 + far * 0.5);
  float w = u_swirl * k * (1.5 - far * 0.6 + a_lot.z * 0.5);
  to = mat2(cos(w), sin(w), -sin(w), cos(w)) * to;
  z += k * (a_lot.z * 1.7 - 0.45);
  float near = 1.0 / (1.0 - z * 0.34);
  gl_Position = vec4((to + p) * near / (u_pane * vec2(${(1 + ROOM.x).toFixed(2)}, ${(1 + ROOM.y).toFixed(2)})) * vec2(1.0, -1.0), 0.0, 1.0);
  v_uv = a_at.xy / u_pane * 0.5 + 0.5; v_in = a_at.z; v_k = k; v_face = cos(turn);
  v_new = step(3.14159, turn); v_glint = pow(abs(sin(turn * 0.5 + ax)), 10.0) * smoothstep(0.05, 0.4, k);
}`;
const FS = `#version 300 es
precision highp float;
in vec2 v_uv; in float v_in, v_face, v_new, v_k, v_glint; out vec4 o;
uniform sampler2D u_old, u_new; uniform vec4 u_fit; uniform float u_crack; uniform vec3 u_glass, u_shine;
void main() {
  vec3 pic = v_new > 0.5 ? texture(u_new, (v_uv - 0.5) * u_fit.zw + 0.5).rgb : texture(u_old, (v_uv - 0.5) * u_fit.xy + 0.5).rgb;
  float loose = smoothstep(0.0, 0.25, v_k);
  pic = mix(pic, pic * mix(vec3(1.0), u_glass * 1.6 + 0.2, 0.55) + u_glass * 0.16, loose);
  vec3 back = mix(u_glass, u_shine, 0.25 + 0.5 * smoothstep(0.2, 0.9, v_uv.y + v_uv.x * 0.4 - 0.2));
  vec3 c = v_face > 0.0 ? pic : back;
  c = mix(c, vec3(1.0), v_glint * 0.75);
  float e = v_in / max(fwidth(v_in), 1e-5);
  float edge = 1.0 - smoothstep(0.8, 2.0, e);
  c = mix(c, vec3(1.0), edge * max(u_crack, min(1.0, loose * 1.2)) * 0.95);
  o = vec4(c, 1.0);
}`;

// The last few pictures, decoded off the main thread and ready to hand over.
const ready = new Map<string, Promise<ImageBitmap | null>>();
const KEEP = 5;
/** A picture for the glass; null if it can't be had. */
export const readyPicture = (src: string) => {
  const was = ready.get(src);
  const picture = was ?? fetch(src).then(r => r.blob()).then(b => createImageBitmap(b)).catch(() => null);
  ready.delete(src);
  ready.set(src, picture);
  for (const old of ready.keys()) { if (ready.size <= KEEP) break; ready.delete(old); }
  return picture;
};

/** The breaking glass, on its own canvas; null without WebGL2. `glass` and `shine` are the backs of the pieces. */
export const makeShatter = (canvas: HTMLCanvasElement) => {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
    const shader = gl.createShader(type) as WebGLShader;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  const u = (name: string) => gl.getUniformLocation(program, name);
  const pieces = gl.createBuffer();
  const pictures = [0, 1].map(() => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([8, 20, 120, 255]));
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
    return t;
  });
  let corners = 0, a = 1.6, hit: Point = [0, 0], swirl = 1, at = 0, last = 0, raf = 0, over: (() => void) | null = null;
  let colours: [number[], number[]] = [[0.04, 0.3, 1], [0.6, 0.95, 1]];

  /** How much of each picture shows, across and down: the pane's covered the way CSS would. */
  const fit = [1, 1, 1, 1];
  const load = (slot: 0 | 1, picture: ImageBitmap) => {
    gl.bindTexture(gl.TEXTURE_2D, pictures[slot]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    const wide = a / (picture.width / picture.height);
    fit[slot * 2] = Math.min(1, wide);
    fit[slot * 2 + 1] = Math.min(1, 1 / wide);
  };

  const draw = () => {
    const p = at / LASTS_MS;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.uniform2f(u('u_pane'), a, 1);
    gl.uniform2f(u('u_hit'), hit[0], hit[1]);
    gl.uniform1f(u('u_out'), Math.min(1, Math.max(0, (p - 0.05) / 0.5)));
    gl.uniform1f(u('u_back'), Math.min(1, Math.max(0, (p - 0.36) / 0.6)));
    gl.uniform1f(u('u_swirl'), swirl);
    gl.uniform4f(u('u_fit'), fit[0], fit[1], fit[2], fit[3]);
    // White along the cracks at the blow, and again as they close.
    gl.uniform1f(u('u_crack'), p < 0.2 ? Math.min(1, p / 0.03) : Math.min(1, Math.max(0, (1 - p) / 0.1)));
    gl.uniform3fv(u('u_glass'), colours[0]);
    gl.uniform3fv(u('u_shine'), colours[1]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, pictures[0]);
    gl.uniform1i(u('u_old'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, pictures[1]);
    gl.uniform1i(u('u_new'), 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindBuffer(gl.ARRAY_BUFFER, pieces);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
    gl.drawArrays(gl.TRIANGLES, 0, corners);
  };
  const frame = (now: number) => {
    // A slow frame holds it up rather than skipping it on.
    at += Math.min(34, now - last);
    last = now;
    if (at >= LASTS_MS) { raf = 0; over?.(); return; }
    draw();
    raf = requestAnimationFrame(frame);
  };

  // The first drawing is the slow one, so it's got out of the way: a few pieces too small to see.
  gl.bindBuffer(gl.ARRAY_BUFFER, pieces);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(21), gl.DYNAMIC_DRAW);
  corners = 3;
  draw();

  return {
    /**
     * Breaks `from`, a pane `w` by `h` CSS pixels, into `to`; `way` is which way
     * it swirls. Asked again before it's done, the pieces stay in the air.
     */
    go: (from: ImageBitmap, to: ImageBitmap, w: number, h: number, way: number, glass: [number[], number[]], done: () => void) => {
      const k = Math.min(1.5, window.devicePixelRatio || 1), W = Math.round(w * (1 + ROOM.x) * k), H = Math.round(h * (1 + ROOM.y) * k);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      a = w / h;
      load(0, from);
      load(1, to);
      colours = glass;
      over = done;
      if (raf) { at = Math.min(at, LASTS_MS * 0.34); return; }
      hit = [(Math.random() - 0.5) * a * 0.9, (Math.random() - 0.5) * 0.9];
      swirl = way < 0 ? -1.15 : 1.15;
      const mesh = fracture(a, hit);
      corners = mesh.length / 7;
      gl.bindBuffer(gl.ARRAY_BUFFER, pieces);
      gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.DYNAMIC_DRAW);
      at = 0;
      last = performance.now();
      draw();
      raf = requestAnimationFrame(frame);
    },
    gone: () => { cancelAnimationFrame(raf); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
};
export type Shatter = NonNullable<ReturnType<typeof makeShatter>>;
