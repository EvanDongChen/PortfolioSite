/**
 * The way into the heist: ragged strokes of red, white and black go across the
 * page one after another; a star turns in the dark while the next one gets
 * ready; then a single cut, and the two halves of the dark slide apart.
 */
import type { Curtain } from '../curtain';
import { starPath } from './star';

const RED = '#e60012', INK = '#0a0a0b', WHITE = '#ffffff', CYAN = '#2ff3ff';
/** The strokes, by when each sets off and where across the screen it runs, as shares of the sweep and of the way down. */
const STROKES: [colour: string, start: number, middle: number, thick: number][] = [
  [RED, 0, 0.2, 0.3], [WHITE, 0.09, 0.62, 0.2], [RED, 0.15, 0.86, 0.36], [INK, 0.24, 0.42, 0.42], [WHITE, 0.33, 0.08, 0.22],
  [INK, 0.37, 0.1, 0.42], [RED, 0.42, 0.72, 0.16], [INK, 0.47, 0.88, 0.5], [INK, 0.55, 0.5, 0.5],
];
const TAKES = 0.42, TILT = -0.2;
const clamp = (t: number) => Math.max(0, Math.min(1, t));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const chance = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

export const makeSlash: Curtain['make'] = (ctx, _density, from, middle) => {
  const { w, h } = middle, wide = Math.hypot(w, h) * 1.12, small = Math.min(w, h) * 0.13;
  const leftwards = from.x > w / 2;

  /** The dark, with its star. `t` keeps on from the close to the open, so the star never jumps. */
  let clock = 0;
  const dark = (size: number) => {
    ctx.fillStyle = INK;
    ctx.fillRect(-w, -h, w * 3, h * 3);
    if (size <= 0) return;
    const step = clock / 0.34, first = Math.floor(step), part = step - first;
    for (let j = 5; j >= 0; j--) {
      const r = small * size * 0.72 ** (5 - j - part);
      ctx.fillStyle = [RED, INK, WHITE, INK][(((j - first) % 4) + 4) % 4];
      starPath(ctx, w / 2, h / 2, Math.min(r, small * size), 0.12 + clock * 0.5);
      ctx.fill();
    }
  };

  return {
    close: (p, t) => {
      ctx.clearRect(0, 0, w, h);
      clock = t;
      if (p >= 1) { dark(clamp((t - 0.62) / 0.16)); return; }
      ctx.save();
      ctx.translate(w / 2, h / 2);
      if (!leftwards) ctx.scale(-1, 1);
      ctx.rotate(TILT);
      STROKES.forEach(([colour, start, middleY, thick], k) => {
        const run = easeOut(clamp((p - start) / TAKES));
        if (run <= 0) return;
        const y = (middleY - 0.5) * wide * 0.92, half = (thick * wide) / 2, tip = wide * 0.55 - run * wide * 1.24;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.moveTo(wide, y - half);
        // Its front's ragged, like a dry brush's.
        for (let i = 0; i <= 8; i++) ctx.lineTo(tip + (i % 2 ? 0.05 + chance(i, k) * 0.13 : 0) * wide, y - half + (i / 8) * half * 2);
        ctx.lineTo(wide, y + half);
        ctx.fill();
      });
      ctx.restore();
    },
    open: (p, t) => {
      ctx.clearRect(0, 0, w, h);
      const hold = clock;
      clock += t;
      const cut = easeOut(clamp(p / 0.16)), apart = clamp((p - 0.17) / 0.83) ** 1.9;
      const a = -0.5, ux = Math.cos(a), uy = Math.sin(a), reach = wide * 0.72;
      for (const side of [-1, 1]) {
        // Each half slides along the cut a little, and away from it a lot.
        const dx = ux * side * apart * w * 0.24 - uy * side * apart * reach, dy = uy * side * apart * w * 0.24 + ux * side * apart * reach;
        const line = (off: number, colour: string) => {
          ctx.fillStyle = colour;
          ctx.beginPath();
          for (const [along, out] of [[-1, 0], [1, 0], [1, off], [-1, off]]) ctx.lineTo(w / 2 + ux * along * wide - uy * side * out, h / 2 + uy * along * wide + ux * side * out);
          ctx.fill();
        };
        ctx.save();
        ctx.translate(dx, dy);
        ctx.beginPath();
        for (const [along, out] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) ctx.lineTo(w / 2 + ux * along * wide - uy * side * out * wide, h / 2 + uy * along * wide + ux * side * out * wide);
        ctx.save();
        ctx.clip();
        dark(1);
        ctx.restore();
        if (apart > 0) { line(26, side < 0 ? CYAN : RED); line(15, WHITE); }
        ctx.restore();
      }
      clock = hold;
      if (apart <= 0) {
        // The cut itself, before anything's moved: thickest where the blade is.
        const at = -0.62 + cut * 1.24;
        ctx.fillStyle = WHITE;
        ctx.beginPath();
        for (const [along, out] of [[-0.62, 0], [at - 0.16, -5], [at, 0], [at - 0.16, 5]]) ctx.lineTo(w / 2 + ux * along * wide - uy * out, h / 2 + uy * along * wide + ux * out);
        ctx.fill();
      }
    },
  };
};
