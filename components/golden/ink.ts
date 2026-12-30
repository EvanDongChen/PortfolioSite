/**
 * Draws the sticker lettering into canvases, once. As live SVG or CSS text its
 * thick rounded strokes get filled again every time they scroll in, scale or
 * spin, which can hold a frame up for a tenth of a second; a finished picture
 * just gets moved about.
 */
const INK = '#0d0b0a', GOLD = '#ffb800';
const sharpness = () => Math.min(2, window.devicePixelRatio || 1);

/** Sizes a canvas to `w` x `h` CSS pixels, and hands back its context in those units. */
const size = (canvas: HTMLCanvasElement, w: number, h: number) => {
  const k = sharpness();
  canvas.width = Math.max(1, Math.ceil(w * k));
  canvas.height = Math.max(1, Math.ceil(h * k));
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(k, 0, 0, k, 0, 0);
  return ctx;
};

// What's far from the window waits its turn, one to an idle moment, so a page doesn't arrive all at once.
const waiting = new Set<() => void>();
const idle = (go: () => void) => { if ('requestIdleCallback' in window) window.requestIdleCallback(go, { timeout: 400 }); else setTimeout(go, 60); };
const next = () => {
  const [draw] = waiting;
  if (!draw) return;
  waiting.delete(draw);
  draw();
  if (waiting.size) idle(next);
};
const later = (draw: () => void) => {
  if (!waiting.size) idle(next);
  waiting.add(draw);
};

/** Calls `draw` for `el` now, and again when it changes size, the fonts arrive, or the page is zoomed; returns the undo. */
export const keepDrawn = (el: HTMLElement, draw: () => void) => {
  let drawnAt = 0;
  const go = () => { drawnAt = sharpness(); draw(); };
  const watch = new ResizeObserver(() => {
    const { top, bottom } = el.getBoundingClientRect();
    if (bottom > -200 && top < window.innerHeight + 200) { waiting.delete(go); go(); } else later(go);
  });
  watch.observe(el);
  const onZoom = () => { if (sharpness() !== drawnAt) later(go); };
  window.addEventListener('resize', onZoom);
  let gone = false;
  if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (!gone) later(go); });
  return () => { gone = true; waiting.delete(go); watch.disconnect(); window.removeEventListener('resize', onZoom); };
};

/** Where each face's baseline sits in a line one em tall. */
const BASELINE = { title: 0.86, plate: 0.8 };
export type Face = keyof typeof BASELINE;

/** The rims from the back forward, in ems: how wide, how far off, what colour ('' is the accent). */
const RIMS: Record<Face, [width: number, dx: number, dy: number, colour: string][]> = {
  title: [[0.44, 0, 0, INK], [0.36, 0, 0, GOLD], [0.17, -0.045, 0.075, INK], [0.17, 0, 0, INK], [0, 0, 0, '#fff']],
  // On a name plate: black, a thin white line, then the colour.
  plate: [[0.3, -0.03, 0.05, INK], [0.075, 0, 0, '#fff'], [0, 0, 0, '']],
};
const TRACKING: Record<Face, number> = { title: 0, plate: 0.01 };

/** How far the rims reach past the letters, in ems. */
export const BLEED = 0.34;

/** One line of lettering over `el`, whose own text it matches; each letter's `size` is in ems. */
export const drawInk = (canvas: HTMLCanvasElement, el: HTMLElement, face: Face, letters: { ch: string; size: number }[]) => {
  const style = getComputedStyle(el), em = parseFloat(style.fontSize), pad = BLEED * em;
  const ctx = size(canvas, el.offsetWidth + pad * 2, el.offsetHeight + pad * 2);
  if (!ctx) return;
  const accent = style.getPropertyValue('--accent').trim() || GOLD;
  const font = (k: number) => `${style.fontStyle} ${style.fontWeight} ${em * k}px ${style.fontFamily}`;
  const y = pad + BASELINE[face] * Math.max(...letters.map(l => l.size)) * em;
  // Letters all one size are set as a line, to keep their kerning.
  const even = letters.every(l => l.size === 1);
  const set: { text: string; font: string; x: number }[] = [];
  if (even) set.push({ text: letters.map(l => l.ch).join(''), font: font(1), x: pad });
  else {
    let x = pad;
    for (const l of letters) {
      ctx.font = font(l.size);
      set.push({ text: l.ch, font: ctx.font, x });
      x += ctx.measureText(l.ch).width + TRACKING[face] * em;
    }
  }
  ctx.lineJoin = 'round';
  for (const [width, dx, dy, colour] of RIMS[face]) {
    ctx.fillStyle = ctx.strokeStyle = colour || accent;
    ctx.lineWidth = width * em;
    for (const l of set) {
      ctx.font = l.font;
      if (width) ctx.strokeText(l.text, l.x + dx * em, y + dy * em);
      ctx.fillText(l.text, l.x + dx * em, y + dy * em);
    }
  }
};
