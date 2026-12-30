/**
 * Ransom-note lettering: every letter cut from somewhere else, in one of three
 * faces, a little out of size and out of true, now and then with its scrap of
 * paper still round it. `cutUp` decides how a line is cut (the same way every
 * time), `measureRansom` sees where the page has left room for it, and
 * `drawRansom` draws it, in a worker (see lettering.ts), so nothing in here but
 * the measuring can touch the page.
 */
import { sharpness } from '../keepDrawn';

export type Face = 'slab' | 'tall' | 'black';
/**
 * Each face as a CSS font at one size, scaled to fit when it's drawn (every new
 * size of a font costs the browser a millisecond or so, and no two letters here
 * are the same size); how tall its capitals stand in it, so they can be set
 * level; and how wide each of `CHARS` is, in thousandths of its size.
 */
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789aenrt-.,:;!?\'"()&/+#%';
const FACES: Record<Face, { font: string; cap: number; widths: number[] }> = {
  slab: {
    font: "400 100px 'Heist Slab', Rockwell, serif", cap: 0.781,
    widths: [806, 775, 722, 804, 713, 632, 782, 840, 420, 666, 835, 653, 1143, 942, 792, 738, 810, 800, 674, 780, 781, 786, 1207, 800, 776, 689, 732, 522, 649, 623, 694, 651, 693, 648, 700, 693, 615, 594, 696, 527, 451],
  },
  tall: {
    font: "400 100px 'Heist Tall', Impact, sans-serif", cap: 0.859,
    widths: [485, 479, 474, 493, 412, 399, 485, 499, 227, 466, 472, 397, 746, 498, 486, 472, 494, 477, 461, 396, 474, 469, 712, 484, 446, 410, 494, 331, 494, 494, 494, 494, 494, 494, 494, 494, 483, 488, 499, 347, 305],
  },
  // Punctuation's always in this one.
  black: {
    font: "900 100px 'Heist Black', 'Arial Black', sans-serif", cap: 0.734,
    widths: [771, 645, 745, 709, 599, 561, 749, 727, 268, 564, 691, 548, 908, 699, 771, 633, 773, 645, 643, 663, 698, 771, 1066, 739, 741, 671, 707, 429, 623, 651, 679, 652, 671, 575, 675, 671, 573, 583, 626, 410, 382, 451, 350, 366, 350, 354, 355, 577, 349, 601, 364, 364, 672, 389, 670, 639, 867],
  },
};

export interface Cut {
  ch: string;
  face: Face;
  /** How tall it stands, in ems (an em is the line's usual capital). */
  tall: number;
  /** Degrees it's turned, and ems it's dropped. */
  turn: number;
  drop: number;
  /** The paper left round it, if there is any. */
  paper?: 'plain' | 'red';
}

/** `light` is white on a black edge; `dark` the other way about, for pale ground; `gold` for the one number that matters. */
export type Tone = 'light' | 'dark' | 'gold';

const seeded = (text: string, seed: number) => {
  let a = seed * 7919 + 17;
  for (const ch of text) a = (Math.imul(a, 31) + ch.charCodeAt(0)) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Letters that read as well small as large, for the odd one out. */
const SMALL = 'aenrt';

/** A line as words of cut letters. Another `seed` cuts it another way; a `tidy` one keeps small titles easy to read. */
export const cutUp = (text: string, seed = 1, tidy = false): Cut[][] => {
  const rand = seeded(text, seed);
  let last: Face | '' = '', sincePaper = 1;
  return text.split(' ').map(word => [...word].map((raw, i) => {
    if (!/[a-z0-9]/i.test(raw)) return { ch: raw, face: 'black', tall: 0.9, turn: 0, drop: 0 };
    const faces = (['slab', 'slab', 'black', 'black', 'tall'] as Face[]).filter(f => f !== last);
    const face = faces[Math.floor(rand() * faces.length)];
    last = face;
    // Paper never touches paper, and turns up at least every fifth letter.
    const paper = sincePaper > (tidy ? 3 : 0) && (sincePaper > (tidy ? 8 : 4) || rand() < 0.24) ? (rand() < 0.3 ? 'red' : 'plain') : undefined;
    sincePaper = paper ? 0 : sincePaper + 1;
    const small = i > 0 && !paper && SMALL.includes(raw.toLowerCase()) && rand() < (tidy ? 0 : 0.2);
    return {
      ch: small ? raw.toLowerCase() : raw.toUpperCase(),
      face, paper,
      tall: (i === 0 ? 1.12 : 0.9) + rand() * (tidy ? 0.12 : 0.2) - (paper ? 0.1 : 0) + (small ? 0.24 : 0),
      turn: (rand() - 0.5) * (paper ? 17 : tidy ? 6 : 11),
      drop: (rand() - 0.5) * (tidy ? 0.06 : 0.11),
    };
  }));
};

/** How much of the line a letter takes up, in ems, with a little room round any paper. */
const widthOf = ({ ch, face, tall, paper }: Cut) => ((FACES[face].widths[CHARS.indexOf(ch)] ?? 600) / 1000) * (tall / FACES[face].cap) + (paper ? 0.2 : -0.01);
/** How wide a word comes out, for the page to leave room for it. */
export const wordWidth = (word: Cut[]) => word.reduce((sum, cut) => sum + widthOf(cut), 0);

/** How far the drawing reaches past the line, in ems. */
export const BLEED = 0.34;
const EDGE = 0.17, RIM = 0.3;
const INKS = { light: ['#ffffff', '#0a0a0b'], dark: ['#0a0a0b', '#ffffff'], gold: ['#ffe500', '#0a0a0b'] };
const RED = '#e60012';

/** A five-pointed star round the origin, as fat as the ones all over the page. */
const star = (ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, r: number, turn = 0) => {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = turn - Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.48 : r;
    ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.closePath();
};

/** A line to be drawn, and where: all in CSS pixels, drawn `sharp` times as big. */
export interface Note {
  words: Cut[][];
  /** Where each word starts, and the middle of its line. */
  boxes: { x: number; y: number }[];
  em: number;
  w: number;
  h: number;
  sharp: number;
  tone: Tone;
  /** Whether it's cut out in the ink's colour as well. */
  rim: boolean;
}

/** `words` as they'll go over `el`, where the page has left a space for each. */
export const measureRansom = (el: HTMLElement, words: Cut[][], tone: Tone, rim: boolean): Note => {
  const em = parseFloat(getComputedStyle(el).fontSize), pad = BLEED * em;
  const boxes = [...el.querySelectorAll<HTMLElement>('[data-word]')].map(w => ({ x: w.offsetLeft, y: w.offsetTop + w.offsetHeight / 2 }));
  return { words, boxes, em, w: el.offsetWidth + pad * 2, h: el.offsetHeight + pad * 2, sharp: sharpness(), tone, rim };
};

export const drawRansom = (canvas: HTMLCanvasElement | OffscreenCanvas, { words, boxes, em, w, h, sharp, tone, rim }: Note) => {
  canvas.width = Math.max(1, Math.ceil(w * sharp));
  canvas.height = Math.max(1, Math.ceil(h * sharp));
  // The processor's several times quicker at this than the graphics card: small letters, each at an angle of its own.
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) return;
  ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
  const pad = BLEED * em;
  const [ink, edge] = INKS[tone];
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 2.4;

  const letters = words.flatMap((word, i) => {
    let along = pad + boxes[i].x;
    return word.map(cut => {
      const { font, cap } = FACES[cut.face], h = cut.tall * em, size = h / cap / 100, room = widthOf(cut) * em;
      along += room;
      ctx.font = font;
      const m = ctx.measureText(cut.ch), wide = (m.actualBoundingBoxRight + m.actualBoundingBoxLeft) * size;
      // Its own middle goes on the line's, but for punctuation, which keeps its place. (In the font's units, as `size` takes them.)
      const y = /[a-z0-9]/i.test(cut.ch) ? (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 : h / 2 / size;
      const x = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2;
      const hw = wide / 2 + 0.1 * em, hh = h / 2 + 0.09 * em, k = 0.05 * em, s = Math.sign(cut.turn) || 1;
      const scrap = [[-hw - k * s, -hh + k], [hw + k, -hh - k * s], [hw - k * s, hh + k], [-hw + k, hh - k * s]];
      return { cut, font, size, x, y, h, wide, scrap, cx: along - room / 2, cy: pad + boxes[i].y + cut.drop * em };
    });
  });
  type Letter = (typeof letters)[number];
  const each = (draw: (l: Letter) => void) => letters.forEach(l => {
    ctx.save();
    ctx.translate(l.cx, l.cy);
    ctx.rotate((l.cut.turn * Math.PI) / 180);
    draw(l);
    ctx.restore();
  });
  /** The letter itself, in the colour that's set: filled, or drawn round if there's a width. */
  const type = ({ cut, font, size, x, y }: Letter, width = 0) => {
    ctx.save();
    ctx.scale(size, size);
    ctx.font = font;
    ctx.lineWidth = width / size;
    if (width) ctx.strokeText(cut.ch, x, y); else ctx.fillText(cut.ch, x, y);
    ctx.restore();
  };
  const trace = ({ scrap }: Letter) => { ctx.beginPath(); scrap.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); };
  const outline = (l: Letter, colour: string, width: number) => {
    ctx.strokeStyle = ctx.fillStyle = colour;
    ctx.lineWidth = width * em;
    if (l.cut.paper) { trace(l); ctx.stroke(); ctx.fill(); } else type(l, width * em);
  };

  // Every edge first, so they run together behind the letters like one cut-out.
  if (rim) each(l => outline(l, ink, RIM));
  each(l => outline(l, edge, EDGE));
  each(l => {
    const { ch, paper, face } = l.cut;
    if (paper) { ctx.fillStyle = paper === 'red' ? RED : ink; trace(l); ctx.fill(); }
    const colour = paper === 'plain' ? edge : paper ? '#ffffff' : ink;
    ctx.fillStyle = colour;
    type(l);
    // An O keeps a star in its eye.
    if (/[O0]/.test(ch) && face !== 'tall') {
      ctx.beginPath();
      ctx.ellipse(0, 0, l.wide * 0.3, l.h * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = paper === 'plain' ? ink : paper ? '#0a0a0b' : edge;
      star(ctx, l.h * 0.33, 0.12);
      ctx.fill();
    }
  });
};
