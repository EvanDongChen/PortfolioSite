/**
 * The way into the full moon: slanting sheets of white, cyan and blue slide
 * across from the switch, the way its menus turn; then a moon waxes in the dark
 * while the page gets ready, and once it's full it opens onto it.
 */
import type { Curtain } from '../curtain';
import { litPath } from './phase';

const INK = '#05082e', DEEP = '#0a22c8', BLUE = '#0b46ff', CYAN = '#35d6ff', WHITE = '#ffffff', RED = '#ff2450', MOON = '#fff4b8';

/** The sheets, by when each sets off and how long it takes to cross, as shares of the sweep. */
const SHEETS: [colour: string, start: number, takes: number][] = [
  [WHITE, 0, 0.5], [CYAN, 0.07, 0.52], [WHITE, 0.17, 0.5], [RED, 0.2, 0.5], [BLUE, 0.215, 0.54], [WHITE, 0.4, 0.5], [DEEP, 0.42, 0.52], [INK, 0.5, 0.5],
];
const clamp = (t: number) => Math.max(0, Math.min(1, t));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export const makeTide: Curtain['make'] = (ctx, _density, from, middle) => {
  const { w, h } = middle;
  /** How far the sheets' leading edges lean. */
  const lean = h * 0.32, across = w + lean;
  const leftwards = from.x > w / 2;
  const reach = Math.hypot(w, h) / 2 + 4, small = Math.min(w, h) * 0.085;

  /** The moon in the middle, `share` of the way through its month, or full. */
  const moon = (r: number, share: number) => {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.35);
    ctx.fillStyle = DEEP;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = MOON;
    ctx.fill(new Path2D(litPath(share, r)));
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = WHITE;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  return {
    close: (p, t) => {
      ctx.clearRect(0, 0, w, h);
      // Each only as far as the one after it, which covers the rest.
      const edges = SHEETS.map(([, start, takes]) => across * easeInOut(clamp((p - start) / takes)));
      ctx.save();
      if (!leftwards) { ctx.translate(w, 0); ctx.scale(-1, 1); }
      SHEETS.forEach(([colour], i) => {
        const reached = edges[i], next = edges[i + 1] ?? 0;
        if (reached <= 0 || (i + 1 < SHEETS.length && next >= across)) return;
        const lead = w - reached, tail = w - next + 1.5;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.moveTo(lead + lean, 0);
        ctx.lineTo(i + 1 < SHEETS.length ? tail + lean : w + lean, 0);
        ctx.lineTo(i + 1 < SHEETS.length ? tail : w + lean, h);
        ctx.lineTo(lead, h);
        ctx.fill();
      });
      ctx.restore();
      const up = clamp((p - 0.86) / 0.14);
      if (up > 0) moon(small * (0.6 + 0.4 * up), 0.02 + 0.48 * clamp((t - 0.6) / 1.4));
    },
    open: p => {
      const swell = p ** 2.1, r = small + (reach * 1.18 - small) * Math.min(1, swell * 1.25 + p * 0.05), hole = reach * 1.02 * clamp((p - 0.16) / 0.84) ** 1.9;
      ctx.clearRect(0, 0, w, h);
      const rings: [number, string][] = [[r * 1.34 + 26 * p, BLUE], [r * 1.2 + 12 * p, CYAN], [r * 1.09 + 6 * p, WHITE], [r, MOON]];
      // The innermost ring that already fills the screen is all there is to see.
      let first = 0;
      rings.forEach(([size], i) => { if (size >= reach) first = i; });
      ctx.fillStyle = rings[0][0] >= reach ? rings[first][1] : INK;
      ctx.fillRect(0, 0, w, h);
      for (const [size, colour] of rings) {
        if (size >= reach) continue;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, size, 0, Math.PI * 2);
        ctx.fill();
      }
      if (hole > 1) {
        ctx.fillStyle = WHITE;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, hole * 1.05 + 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, hole, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
    },
  };
};
