import React, { useEffect, useRef } from 'react';
import { SurfelFrame, SurfelView, ViewConfig, WorldLight } from '../lib/surfelView';
import { Cam, SceneBase } from '../lib/surfelKit';
import { usePerformance, PerformanceTier } from '../contexts/PerformanceContext';

// Screen pixels per art pixel; phones get a finer grid so the creatures keep their detail.
const PIXEL_SIZE: Record<PerformanceTier, number> = { high: 4, medium: 5, low: 6 };
const pixelFor = (tier: PerformanceTier, w: number) => (w < 640 ? Math.max(3, PIXEL_SIZE[tier] - 1) : PIXEL_SIZE[tier]);
/** How far the camera leans with the pointer, in CSS pixels at the content's depth. */
const LEAN = 36;
const REBUILD_MS = 250;

/** What a surfel world gives the host: how to build it, step it and light it. */
export interface SurfelWorld<S extends SceneBase> {
  config: ViewConfig;
  /** Builds a scene on the main thread, when there's no worker. */
  build: (w: number, h: number, page: number) => S;
  /** A worker that answers {id, w, h, page} with {id, scene}; null to build here. */
  worker: () => Worker | null;
  /** Runs the world for a frame and returns its light. */
  step: (scene: S, fr: SurfelFrame) => WorldLight;
  /** A click in the window, for worlds whose creatures answer one. */
  click?: (scene: S, cam: Cam, x: number, y: number) => void;
}

interface SurfelCanvasProps<S extends SceneBase> {
  world: SurfelWorld<S>;
  onReady: () => void;
  /** Called with the view once it exists (and null when it goes), for the debug panel. */
  onView?: (view: { scene: S | null; cam: () => Cam; setSpeed: (s: number) => void } | null) => void;
  className: string;
  /** In development the view is exposed as window[devName]. */
  devName: string;
}

/**
 * A surfel world behind the content (lib/surfelView.ts), on one fixed canvas the
 * size of the window. The camera follows the page's scroll, snapped to whole art
 * pixels, and the canvas is nudged by what's left over, so things at the
 * content's depth scroll exactly with it and the rest parallax behind. The
 * pointer leans the camera a little, to show it's 3D.
 */
function SurfelCanvas<S extends SceneBase>({ world, onReady, onView, className, devName }: SurfelCanvasProps<S>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { tier, reducedMotion, frameRate } = usePerformance();
  const settings = useRef({ tier, reducedMotion, frameRate });
  settings.current = { tier, reducedMotion, frameRate };
  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  const viewRef = useRef(onView);
  viewRef.current = onView;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let view: SurfelView<S>;
    try {
      view = new SurfelView<S>(canvas, pixelFor(settings.current.tier, window.innerWidth), world.config);
    } catch {
      readyRef.current();
      return;
    }
    let built = { w: 0, h: 0, page: 0 };
    let hasScene = false;
    let worker: Worker | null = null;
    try {
      worker = world.worker();
    } catch {
      worker = null;
    }
    let buildId = 0;
    if (worker) {
      worker.onmessage = (e: MessageEvent<{ id: number; scene: S }>) => {
        if (e.data.id !== buildId) return;
        view.setScene(e.data.scene);
        hasScene = true;
      };
    }
    const build = () => {
      const w = window.innerWidth, h = window.innerHeight;
      const page = Math.max(document.documentElement.scrollHeight, h);
      built = { w, h, page };
      if (worker) worker.postMessage({ id: ++buildId, w, h, page });
      else { view.setScene(world.build(w, h, page)); hasScene = true; }
    };
    build();

    let rebuildTimer = 0;
    const maybeRebuild = () => {
      const w = window.innerWidth, h = window.innerHeight;
      const page = document.documentElement.scrollHeight;
      if (w === built.w && Math.abs(h - built.h) < built.h * 0.2 && Math.abs(page - built.page) < built.page * 0.08) return;
      clearTimeout(rebuildTimer);
      rebuildTimer = window.setTimeout(build, REBUILD_MS);
    };
    const observer = new ResizeObserver(maybeRebuild);
    observer.observe(document.body);
    window.addEventListener('resize', maybeRebuild);

    const lean = { x: 0, y: 0, tx: 0, ty: 0 };
    let pointer: { x: number; y: number } | null = null;
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer = { x: e.clientX, y: e.clientY };
      lean.tx = (e.clientX / window.innerWidth - 0.5) * LEAN;
      lean.ty = (e.clientY / window.innerHeight - 0.5) * LEAN * 0.6;
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    const onLeave = () => { pointer = null; };
    document.documentElement.addEventListener('mouseleave', onLeave);
    const cam = (): Cam => ({ viewW: window.innerWidth, viewH: window.innerHeight, scrollY: window.scrollY, offX: lean.x, offY: lean.y });
    // Clicks on the world itself (not on the content's links and cards).
    const onClick = (e: MouseEvent) => {
      if (!world.click || !view.scene) return;
      const el = e.target as Element | null;
      if (el?.closest('a, button, input, .content-card, .project-card, [data-reef-ui]')) return;
      world.click(view.scene, cam(), e.clientX, e.clientY);
    };
    window.addEventListener('click', onClick);

    let raf = 0;
    let last = performance.now();
    let lastDraw = 0;
    let time = 0;
    let speed = 1;
    viewRef.current?.({ get scene() { return view.scene; }, cam, setSpeed: s => { speed = s; } });
    let first = true;
    let shownSize = '';
    let shownShift = NaN;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!hasScene || !view.scene) return;
      const { tier: t, reducedMotion: still, frameRate: fps } = settings.current;
      if (now - lastDraw < 1000 / fps - 2) return;
      const dt = Math.min(0.1, (now - last) / 1000) * speed;
      last = now;
      lastDraw = now;
      if (!still) time += dt;
      const w = window.innerWidth, h = window.innerHeight;
      const px = pixelFor(t, w);
      const { w: aw, h: ah } = view.resize(w, h, px);
      const size = `${aw * px}x${ah * px}`;
      if (size !== shownSize) { shownSize = size; canvas.style.width = `${aw * px}px`; canvas.style.height = `${ah * px}px`; }
      const ease = still ? 1 : 1 - Math.exp(-dt * 3);
      lean.x += (lean.tx + (still ? 0 : Math.sin(time * 0.13) * 6) - lean.x) * ease;
      lean.y += (lean.ty + (still ? 0 : Math.cos(time * 0.11) * 4) - lean.y) * ease;
      const scroll = window.scrollY;
      const snapped = Math.floor(scroll / px) * px;
      if (snapped - scroll !== shownShift) { shownShift = snapped - scroll; canvas.style.transform = `translate3d(0, ${shownShift}px, 0)`; }
      const fr: SurfelFrame = { viewW: w, viewH: h, scrollY: snapped, offX: lean.x, offY: lean.y, time, dt: still ? 0 : dt, pointer };
      const light = world.step(view.scene, fr);
      view.draw(fr, light);
      if (first) { first = false; readyRef.current(); }
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
    };
    document.addEventListener('visibilitychange', onVisibility);
    raf = requestAnimationFrame(frame);
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>)[devName] = { view, build, cam, setSpeed: (s: number) => { speed = s; } };

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(rebuildTimer);
      observer.disconnect();
      window.removeEventListener('resize', maybeRebuild);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('click', onClick);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      worker?.terminate();
      view.dispose();
      viewRef.current?.(null);
    };
  }, [world, devName]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`${className} fixed left-0 top-0 pointer-events-none`}
      style={{ zIndex: 0, imageRendering: 'pixelated' }}
    />
  );
}

export default SurfelCanvas;
