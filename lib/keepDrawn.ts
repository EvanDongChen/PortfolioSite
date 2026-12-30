/**
 * For lettering drawn into canvases, once. As live SVG or CSS text its thick
 * rounded strokes get filled again every time they scroll in, scale or spin,
 * which can hold a frame up for a tenth of a second; a finished picture just
 * gets moved about.
 */
const sharpness = () => Math.min(2, window.devicePixelRatio || 1);

/**
 * Sizes a canvas to `w` x `h` CSS pixels, and hands back its context in those
 * units. `soft` has the processor draw it rather than the graphics card, which
 * for a line of small, much-turned letters is several times quicker.
 */
export const sizeCanvas = (canvas: HTMLCanvasElement, w: number, h: number, soft = false) => {
  const k = sharpness();
  canvas.width = Math.max(1, Math.ceil(w * k));
  canvas.height = Math.max(1, Math.ceil(h * k));
  const ctx = canvas.getContext('2d', { willReadFrequently: soft });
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
