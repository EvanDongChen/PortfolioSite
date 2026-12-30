import { heroSlide } from './heroSlide';

/** The window and the page a 3D world's scene is laid out for, and where the hero's words and photo are on it. */
export interface Layout { w: number; h: number; page: number; hero: { x: number; y: number; w: number; h: number }[] }

/** What a 3D world needs before it can show anything: a canvas with its view, and the worker that builds its scene. */
export interface Stage<V> {
  canvas: HTMLCanvasElement;
  view: V;
  worker: Worker | null;
  /** The scene that was asked for before the page was up (as build 0): what it was laid out for, and what the worker's sent back so far. */
  ahead: { layout: Layout; mail: MessageEvent[] } | null;
}

/** How each 3D world was laid out when it was last up, the latest last. */
const seen = new Map<string, Layout>();

/** Measures the page a 3D world is on, and remembers it. */
export const measure = (page: string): Layout => {
  const w = window.innerWidth, h = window.innerHeight;
  const up = window.scrollY - heroSlide();
  const hero = Array.from(document.querySelectorAll('#home > *'), el => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top + up, w: r.width, h: r.height };
  });
  const layout = { w, h, page: Math.max(document.documentElement.scrollHeight, h), hero };
  seen.delete(page);
  seen.set(page, layout);
  return layout;
};

/** How a page is likely to be laid out: as it was the last time, or else like the last 3D world, which has the same content. */
const expected = (page: string) => {
  const layout = seen.get(page) ?? [...seen.values()].pop();
  return layout && layout.w === window.innerWidth && layout.h === window.innerHeight ? layout : null;
};
/** Whether a scene laid out for one page will do for another. The worlds' pages are within about 1% of each other. */
const near = (a: Layout, b: Layout) => a.w === b.w && a.h === b.h && Math.abs(a.page - b.page) < b.page * 0.02;

/** How long a stage is kept for a page that isn't then opened. */
const KEEP_MS = 30_000;
const starts = new Map<string, () => void>();

/**
 * Lets a 3D world be started on as soon as its code is in, while the page before it
 * is still up: its shaders compile, its worker starts, and its scene is built from
 * how the page is expected to be laid out. Returns what the world's component takes
 * its stage with when it mounts, which makes one there and then if none is waiting,
 * and throws if the browser can't.
 */
export const makeStage = <V extends { dispose: () => void }>(page: string, name: string, view: (canvas: HTMLCanvasElement) => V, worker: () => Worker) => {
  let waiting: Stage<V> | null = null;
  let timer = 0;
  const boot = () => { try { return worker(); } catch { return null; } };
  const make = (): Stage<V> => {
    const canvas = document.createElement('canvas');
    canvas.className = `${name} fixed left-0 top-0 pointer-events-none`;
    canvas.style.zIndex = '0';
    canvas.style.imageRendering = 'pixelated';
    return { canvas, view: view(canvas), worker: boot(), ahead: null };
  };
  const drop = () => { waiting?.worker?.terminate(); waiting?.view.dispose(); waiting = null; };
  const start = () => {
    clearTimeout(timer);
    timer = window.setTimeout(drop, KEEP_MS);
    if (waiting) return;
    // If it can't be made, the component will find that out, and do without.
    try { waiting = make(); } catch { return; }
    const layout = expected(page), { worker } = waiting;
    if (!layout || !worker) return;
    const mail: MessageEvent[] = [];
    waiting.ahead = { layout, mail };
    worker.onmessage = e => { mail.push(e); };
    worker.postMessage({ id: 0, ...layout });
  };
  starts.set(page, start);
  return () => {
    clearTimeout(timer);
    const stage = waiting ?? make();
    waiting = null;
    if (stage.ahead && !near(stage.ahead.layout, measure(page))) {
      // The page isn't as expected, so what's being built is no use.
      stage.worker?.terminate();
      stage.worker = boot();
      stage.ahead = null;
    }
    return stage;
  };
};

/** Starts on a page, if it's a 3D world and its code is in. */
export const setStage = (page: string) => starts.get(page)?.();
