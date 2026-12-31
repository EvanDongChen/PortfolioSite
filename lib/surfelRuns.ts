/** Numbers per surfel (see `Rows`), and where some of them are. */
const ROW = 11, RADIUS = 6, BODY = 9, FLAGS = 10;
/** Numbers per body in the pose texture, which starts with three rows of a 3x4 matrix. */
const POSE = 20;
/** The longest stretch checked as one, so a body as long as the page is drawn only where it shows. */
const STRETCH = 4096;
/** Surfels out of view that cost less to draw than another draw call. */
const GAP = 1500;
/** How far (CSS px) past the window still counts as in it. */
const PAD = 12;
/** The shaders' near plane. */
const NEAR = 20;

/** The camera, as the shaders have it: where it is, its focal length, its lean and the window's size. */
export interface Eye { x: number; y: number; f: number; offX: number; offY: number; viewW: number; viewH: number }

/**
 * A 3D scene's surfels in short stretches, so only the ones that could be on
 * screen are drawn. Most of a page's planets, islands or food are above or below
 * the window at any time, and running the shader for them all was most of the work.
 */
export class SurfelRuns {
  /** Per stretch: its body, its first surfel and how many. */
  private spans: number[] = [];
  /** Per stretch: a sphere round it in its body's frame. */
  private spheres: number[] = [];

  /**
   * `moving` is the flags of surfels the shader moves within their body (antennae,
   * whiskers, curling edges): as far again as they are from its middle, plus `loose`.
   */
  constructor(rows: Float32Array, moving: number, loose = 0) {
    const n = rows.length;
    for (let at = 0; at < n;) {
      const body = rows[at + BODY];
      const last = Math.min(n, at + STRETCH * ROW);
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      let end = at;
      for (; end < last && rows[end + BODY] === body; end += ROW) {
        const x = rows[end], y = rows[end + 1], z = rows[end + 2];
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
      let reach = 0;
      for (let i = at; i < end; i += ROW) {
        const x = rows[i], y = rows[i + 1], z = rows[i + 2];
        let r = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) + rows[i + RADIUS];
        if (rows[i + FLAGS] & moving) r += Math.sqrt(x * x + y * y + z * z) + loose;
        if (r > reach) reach = r;
      }
      this.spans.push(body, at / ROW, (end - at) / ROW);
      this.spheres.push(cx, cy, cz, reach);
      at = end;
    }
  }

  /** Draws the stretches that may be in view, with their buffers and the program already bound. */
  draw(gl: WebGL2RenderingContext, pose: Float32Array, eye: Eye) {
    const { spans, spheres } = this;
    const left = -eye.viewW / 2 - eye.offX - PAD, right = eye.viewW / 2 - eye.offX + PAD;
    const top = -eye.viewH / 2 - eye.offY - PAD, bottom = eye.viewH / 2 - eye.offY + PAD;
    let from = 0, to = -1;
    for (let i = 0, j = 0; i < spans.length; i += 3, j += 4) {
      const o = spans[i] * POSE;
      const cx = spheres[j], cy = spheres[j + 1], cz = spheres[j + 2];
      const a = pose[o], b = pose[o + 1], c = pose[o + 2];
      const d = pose[o + 4], e = pose[o + 5], f = pose[o + 6];
      const g = pose[o + 8], h = pose[o + 9], k = pose[o + 10];
      const grown = Math.sqrt(Math.max(1, a * a + d * d + g * g, b * b + e * e + h * h, c * c + f * f + k * k));
      const r = spheres[j + 3] * grown;
      const deep = eye.f - (g * cx + h * cy + k * cz + pose[o + 11]);
      const near = deep - r, far = deep + r;
      if (far < NEAR) continue;
      if (near > NEAR) {
        const x = a * cx + b * cy + c * cz + pose[o + 3] - eye.x;
        const y = d * cx + e * cy + f * cz + pose[o + 7] - eye.y;
        // Each edge is furthest out at whichever end of the depth spreads it more.
        const x0 = x - r, x1 = x + r, y0 = y - r, y1 = y + r;
        if ((x1 * eye.f) / (x1 > 0 ? near : far) < left || (x0 * eye.f) / (x0 > 0 ? far : near) > right) continue;
        if ((y1 * eye.f) / (y1 > 0 ? near : far) < top || (y0 * eye.f) / (y0 > 0 ? far : near) > bottom) continue;
      }
      const first = spans[i + 1];
      if (to < 0) from = first;
      else if (first - to > GAP) { gl.drawArrays(gl.POINTS, from, to - from); from = first; }
      to = first + spans[i + 2];
    }
    if (to > 0) gl.drawArrays(gl.POINTS, from, to - from);
  }
}
