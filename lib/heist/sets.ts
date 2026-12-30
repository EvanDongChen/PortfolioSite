/**
 * The set behind each section of the heist, painted flat into a canvas the size
 * of the window (components/heist/Backdrop.tsx): stars inside stars coming at
 * you, ink that boils, streaks, searchlights. Straight edges only, which cost
 * next to nothing to fill, and drawn a couple of dozen times a second, which is
 * how the look moves anyway.
 */
import { starPath } from './star';

export interface Palette { red: string; dark: string; deep: string; ink: string; coal: string; white: string; grey: string; cyan: string }
export const DAY: Palette = { red: '#e60012', dark: '#b8000e', deep: '#7a0009', ink: '#0a0a0b', coal: '#1b1b1f', white: '#ffffff', grey: '#c9c9d0', cyan: '#2ff3ff' };
/** Through the third eye, where only what can be pressed keeps its colour. */
export const EYE: Palette = { red: '#141a3c', dark: '#0f1430', deep: '#0b0f26', ink: '#05060f', coal: '#0a0d20', white: '#2b3363', grey: '#20274f', cyan: '#2b3363' };

export interface View {
  w: number;
  h: number;
  /** Seconds since the section came on. */
  t: number;
  /** Where the thing it's all behind stands, and how big that is, in the canvas. */
  x: number;
  y: number;
  r: number;
}
export type Paint = (ctx: CanvasRenderingContext2D, view: View, ink: Palette) => void;

const TAU = Math.PI * 2, WAIST = 0.48;
/** The same number for the same whole numbers: which way something jitters this drawing. */
const chance = (a: number, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Stars inside stars, each `every` seconds behind the last, growing till they're off the screen. */
const nested = (ctx: CanvasRenderingContext2D, { w, h, t, x, y }: View, colours: string[], { every = 1.5, grow = 1.26, turn = 0.1, spin = 0.03, from = 5 } = {}) => {
  const reach = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
  const step = t / every + 40, first = Math.floor(step), n = colours.length;
  const size = (j: number) => from * grow ** (j + step - first);
  let j = 0;
  while (size(j) * WAIST < reach) j++;
  const colour = (i: number) => colours[(((i - first) % n) + n) % n];
  ctx.fillStyle = colour(j);
  ctx.fillRect(0, 0, w, h);
  for (j--; j >= 0; j--) {
    ctx.fillStyle = colour(j);
    starPath(ctx, x, y, size(j), turn + t * spin);
    ctx.fill();
  }
};

/** A burst with every other point long: drawn afresh eight times a second, it boils like a cartoon. */
const burst = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, points: number, t: number, { waist = 0.62, wild = 0.2, turn = 0, seed = 0 } = {}) => {
  const frame = Math.floor(t * 8) % 3;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = turn + (i / (points * 2)) * TAU, still = chance(i, seed), live = chance(i, seed + 7 + frame);
    const d = r * ((i % 2 ? waist : 1) + (still - 0.5) * wild + (live - 0.5) * 0.045);
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
};

/** Dots dwindling away from an edge: drawn once for each colour, then laid down like a transfer. */
const transfers = new Map<string, HTMLCanvasElement>();
const halftone = (colour: string, size: number, rows: number, columns = 40) => {
  const key = `${colour} ${size} ${rows} ${columns}`;
  let sheet = transfers.get(key);
  if (sheet) return sheet;
  sheet = document.createElement('canvas');
  sheet.width = columns * size;
  sheet.height = (rows * size) / 2;
  const c = sheet.getContext('2d');
  if (c) {
    c.fillStyle = colour;
    c.beginPath();
    for (let row = 0; row < rows; row++) {
      const r = size * 0.44 * (1 - row / rows) ** 0.75;
      for (let k = 0; k <= columns; k++) {
        const x = (k + (row % 2) / 2) * size, y = ((row + 0.5) * size) / 2;
        c.moveTo(x + r, y);
        c.arc(x, y, r, 0, TAU);
      }
    }
    c.fill();
  }
  transfers.set(key, sheet);
  return sheet;
};
const layDots = (ctx: CanvasRenderingContext2D, colour: string, x: number, y: number, wide: number, turn: number, { size = 22, rows = 26 } = {}) => {
  const sheet = halftone(colour, size, rows);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  for (let at = 0; at < wide; at += sheet.width) ctx.drawImage(sheet, at, 0);
  ctx.restore();
};

const poly = (ctx: CanvasRenderingContext2D, colour: string, points: number[][]) => {
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
};

/** The opening: red on red, with Evan's poster on a splash of ink. */
const home: Paint = (ctx, view, ink) => {
  const { w, h, t, x, y, r } = view;
  nested(ctx, view, [ink.red, ink.dark]);
  layDots(ctx, ink.ink, -20, h + 6, w * 0.7, 0, { size: 26, rows: 24 });
  ctx.save();
  ctx.scale(1, -1);
  layDots(ctx, ink.ink, -20, -h - 4, w * 0.62, 0.03, { size: 26, rows: 20 });
  ctx.restore();
  // The splash, edged in white, with stars of its own inside it.
  ctx.fillStyle = ink.white;
  burst(ctx, x, y, r * 1.84, 13, t, SPLASH);
  ctx.fill();
  ctx.save();
  burst(ctx, x, y, r * 1.73, 13, t, SPLASH);
  ctx.clip();
  nested(ctx, view, [ink.ink, ink.coal, ink.ink, ink.red], { every: 0.9, turn: -0.14, spin: -0.05, from: r * 0.4 });
  ctx.restore();
};
const SPLASH = { waist: 0.6, wild: 0.34, turn: 0.1, seed: 3 };

/** The wall the cards are pinned to, in the dark, with ink flung at it. */
const projects: Paint = (ctx, view, ink) => {
  const { w, h, t, x, y, r } = view;
  nested(ctx, view, [ink.ink, ink.coal], { every: 2, turn: 0.2, spin: 0.02 });
  ctx.fillStyle = ink.white;
  burst(ctx, x, y, r * 1.42, 17, t, INK);
  ctx.fill();
  ctx.fillStyle = ink.red;
  burst(ctx, x, y, r * 1.36, 17, t, INK);
  ctx.fill();
  layDots(ctx, ink.red, -20, h - 180, w * 0.8, -0.05, { size: 24, rows: 18 });
};
const INK = { waist: 0.66, wild: 0.42, turn: 0.3, seed: 11 };

/** The chat: red, with somebody's brush dragged across it again and again. */
const experience: Paint = (ctx, view, ink) => {
  const { w, h, t } = view;
  nested(ctx, { ...view, x: w * 0.72, y: h * 0.4 }, [ink.red, ink.dark], { every: 2.2, turn: -0.2, spin: -0.02 });
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-0.16);
  const wide = Math.hypot(w, h);
  ctx.fillStyle = ink.ink;
  // Scratches: each a thin sliver that crosses, waits its turn and comes again somewhere else.
  for (let i = 0; i < 16; i++) {
    const lap = t * (0.16 + chance(i) * 0.2) + chance(i, 1), n = Math.floor(lap), p = lap - n;
    const y = (chance(i, n + 2) - 0.5) * wide, thick = 2 + chance(i, n + 3) * 9, long = wide * (0.2 + chance(i, n + 4) * 0.5);
    const x = -wide * 0.5 - long + p * (wide + long * 2);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + long * 0.7, y - thick);
    ctx.lineTo(x + long, y - thick * 0.3);
    ctx.lineTo(x + long * 0.5, y + thick * 0.6);
    ctx.fill();
  }
  ctx.restore();
  layDots(ctx, ink.ink, -20, h + 4, w + 40, 0, { size: 26, rows: 18 });
};

/** Black, slashed right across. */
const education: Paint = (ctx, view, ink) => {
  const { w, h, t, x, y, r } = view;
  nested(ctx, view, [ink.ink, ink.coal], { every: 2.4, turn: 0.1, spin: 0.02 });
  const frame = Math.floor(t * 8) % 3, tear = (i: number, much: number) => (chance(i, 3) - 0.5) * much + (chance(i, 20 + frame) - 0.5) * 9;
  const slash = (half: number, colour: string) => {
    const top: number[][] = [], bottom: number[][] = [];
    for (let i = 0; i <= 14; i++) {
      const at = i / 14, px = -60 + at * (w + 120), py = y + r * 0.5 - (px - x) * 0.34;
      const swell = half * (0.55 + 0.6 * Math.sin(at * Math.PI));
      top.push([px, py - swell + tear(i, half * 0.5)]);
      bottom.unshift([px, py + swell + tear(i + 40, half * 0.5)]);
    }
    poly(ctx, colour, [...top, ...bottom]);
  };
  slash(h * 0.24 + 9, ink.white);
  slash(h * 0.24, ink.red);
};

/** Paper white, with one big star. */
const skills: Paint = (ctx, view, ink) => {
  const { t, x, y, r } = view;
  nested(ctx, view, [ink.white, ink === DAY ? '#ebebef' : ink.grey], { every: 2, turn: 0.12, spin: 0.02 });
  ctx.fillStyle = ink.ink;
  burst(ctx, x, y, r * 1.4, 15, t, { waist: 0.68, wild: 0.26, turn: 0.2, seed: 5 });
  ctx.fill();
  ctx.save();
  burst(ctx, x, y, r * 1.34, 15, t, { waist: 0.68, wild: 0.26, turn: 0.2, seed: 5 });
  ctx.clip();
  nested(ctx, view, [ink.red, ink.ink, ink.white, ink.ink], { every: 1.1, grow: 1.34, turn: 0.16, spin: 0.06, from: 14 });
  ctx.restore();
};

/** A city leaning in from both sides, drawn once for each size of window. */
let city: { key: string; sheet: HTMLCanvasElement } | null = null;
const skyline = (w: number, h: number, ink: Palette) => {
  const key = `${w} ${h} ${ink.ink}`;
  if (city?.key === key) return city.sheet;
  const sheet = document.createElement('canvas');
  sheet.width = Math.max(1, Math.round(w));
  sheet.height = Math.max(1, Math.round(h));
  const c = sheet.getContext('2d');
  if (c) {
    /** A row of towers along the bottom, tallest at the sides, each leaning towards the middle. */
    const row = (colour: string, seed: number, tall: number, wide: number, windows: string) => {
      for (let i = 0, x = -30; x < w + 30; i++) {
        const bw = wide * (0.7 + chance(i, seed) * 0.9), mid = (x + bw / 2 - w / 2) / (w / 2);
        const bh = h * tall * (0.34 + 0.75 * Math.abs(mid) ** 1.3 + (chance(i, seed + 1) - 0.5) * 0.24), lean = -mid * bh * 0.2;
        const slope = (chance(i, seed + 2) - 0.5) * 30, base = h + 10;
        poly(c, colour, [[x, base], [x + lean, base - bh + slope], [x + bw * 0.4 + lean, base - bh - 6 + slope * 0.4], [x + bw * 0.42 + lean, base - bh - 14 - chance(i, 9) * 30], [x + bw * 0.6 + lean, base - bh - 10 - chance(i, 9) * 30], [x + bw * 0.6 + lean, base - bh - 4], [x + bw * 0.94 + lean, base - bh], [x + bw, base]]);
        if (windows) for (let k = 0; k < 12; k++) {
          const u = 0.14 + 0.24 * Math.floor(chance(i * 13 + k, seed) * 4), v = 0.1 + 0.075 * Math.floor(chance(i * 13 + k, seed + 5) * 10), lx = x + bw * u + lean * v;
          poly(c, windows, [[lx, base - bh * v], [lx + lean * 0.03, base - bh * (v + 0.034)], [lx + bw * 0.1 + lean * 0.03, base - bh * (v + 0.034)], [lx + bw * 0.1, base - bh * v]]);
        }
        x += bw * 0.96;
      }
    };
    row(ink.deep, 31, 0.86, w * 0.07 + 30, '');
    row(ink.ink, 47, 0.62, w * 0.08 + 40, ink.red);
  }
  city = { key, sheet };
  return sheet;
};

/** The city at night, searchlights over it, and cards coming down like snow. */
const contact: Paint = (ctx, view, ink) => {
  const { w, h, t } = view;
  nested(ctx, { ...view, x: w / 2, y: h * 0.42 }, [ink.red, ink.dark], { every: 1.8, turn: 0.1, spin: 0.03 });
  for (const [at, phase, speed] of [[0.16, 0, 0.5], [0.86, 2, 0.43], [0.52, 4, 0.36]]) {
    const a = -Math.PI / 2 + Math.sin(t * speed + phase) * 0.55, long = Math.hypot(w, h), x = w * at, y = h * 1.02, wide = 0.085;
    poly(ctx, ink === DAY ? '#ff4a52' : ink.white, [[x - 8, y], [x + Math.cos(a - wide) * long, y + Math.sin(a - wide) * long], [x + Math.cos(a + wide) * long, y + Math.sin(a + wide) * long], [x + 8, y]]);
  }
  ctx.drawImage(skyline(w, h, ink), 0, 0, w, h);
  for (let i = 0; i < 18; i++) {
    const near = 0.5 + chance(i, 60), fall = (t * (26 + 34 * near) + chance(i, 61) * h * 1.2) % (h * 1.2) - h * 0.1;
    const x = chance(i, 62) * w + Math.sin(t * 0.8 + i) * 34, turn = t * (0.5 + chance(i, 63)) + i, flip = Math.cos(t * (1.6 + chance(i, 64)) + i * 2), s = 15 * near;
    const cos = Math.cos(turn), sin = Math.sin(turn), at = (u: number, v: number) => [x + (u * cos - v * flip * sin) * s, fall + (u * sin + v * flip * cos) * s];
    poly(ctx, flip > 0 ? ink.white : ink.ink, [at(-1, -0.62), at(1, -0.62), at(1, 0.62), at(-1, 0.62)]);
    if (flip > 0.2) poly(ctx, ink.red, [at(-0.5, -0.3), at(0.5, -0.3), at(0, 0.4)]);
  }
};

export const SETS = { home, projects, experience, education, skills, contact } satisfies Record<string, Paint>;
export type SetName = keyof typeof SETS;
