import React, { useEffect, useRef } from 'react';
import { OrigamiScene, buildScene } from '../../lib/origami/origami';
import { dropSheet, poke, startBreeze, startUnfold } from '../../lib/origami/origamiLife';
import { OrigamiView } from '../../lib/origami/origamiView';
import { OrigamiDebugActions } from './OrigamiDebugPanel';
import { usePerformance, PerformanceTier } from '../../contexts/PerformanceContext';

// Screen pixels per art pixel: finer than the other worlds, so the pixel look is a light touch over crisp paper.
const PIXEL_SIZE: Record<PerformanceTier, number> = { high: 3, medium: 4, low: 5 };
const pixelFor = (tier: PerformanceTier, w: number) => (w < 640 ? Math.max(3, PIXEL_SIZE[tier] - 1) : PIXEL_SIZE[tier]);
/** How far the camera leans with the pointer, in CSS pixels. */
const LEAN = 24;
const REBUILD_MS = 250;
/** What a click on the page lands on that isn't the world: the page's own content and controls. */
const CONTENT = 'a, button, input, textarea, select, label, .content-card, .project-card, .site-header, [data-reef-ui], [role="dialog"]';

interface OrigamiWorldProps {
  onReady: () => void;
  debug?: React.MutableRefObject<OrigamiDebugActions | null>;
}

/**
 * The origami world behind the content (see lib/origami/origamiView.ts), on one
 * fixed canvas the size of the window. The camera follows the scroll, snapped
 * to whole art pixels, so the water scrolls exactly with the content and
 * whatever flies above it parallaxes a little. Clicking a paper creature
 * unfolds it into a sheet, which folds up again as something else.
 */
const OrigamiWorld: React.FC<OrigamiWorldProps> = ({ onReady, debug }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { tier, reducedMotion, frameRate } = usePerformance();
  const settings = useRef({ tier, reducedMotion, frameRate });
  settings.current = { tier, reducedMotion, frameRate };
  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  const debugRef = useRef(debug);
  debugRef.current = debug;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let view: OrigamiView;
    try {
      view = new OrigamiView(canvas, pixelFor(settings.current.tier, window.innerWidth));
    } catch {
      readyRef.current();
      return;
    }
    let built = { w: 0, h: 0, page: 0 };
    let hasScene = false;
    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('../../lib/origami/origamiWorker.ts', import.meta.url), { type: 'module' });
    } catch {
      worker = null;
    }
    let buildId = 0;
    if (worker) {
      worker.onmessage = (e: MessageEvent<{ id: number; scene: OrigamiScene }>) => {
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
      else { view.setScene(buildScene(w, h, page)); hasScene = true; }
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
    const camNow = () => ({ viewW: window.innerWidth, viewH: window.innerHeight, scrollY: window.scrollY, offX: lean.x, offY: lean.y });
    // A click on a paper creature (not on the page's content) unfolds it.
    const onClick = (e: MouseEvent) => {
      const sc = view.scene;
      if (!sc || (e.target as Element | null)?.closest?.(CONTENT)) return;
      poke(sc, camNow(), e.clientX, e.clientY);
    };
    window.addEventListener('click', onClick);

    let raf = 0;
    let last = performance.now();
    let lastDraw = 0;
    let time = 0;
    let speed = 1;
    if (debugRef.current) {
      debugRef.current.current = {
        drop: model => { const sc = view.scene; if (sc) dropSheet(sc, camNow(), model, [window.innerWidth * (window.innerWidth < 640 ? 0.5 : 0.82), window.innerHeight * 0.55]); },
        unfold: () => {
          const sc = view.scene;
          if (!sc) return;
          const cam = camNow();
          const p = sc.life.papers.find(q => (q.mode === 'rest' || q.mode === 'sail' || q.mode === 'sit') && q.p[2] > cam.scrollY && q.p[2] < cam.scrollY + cam.viewH);
          if (p) startUnfold(p, p.model === 'crane' ? 'boat' : 'crane');
        },
        callCranes: () => {
          const sc = view.scene;
          if (!sc) return;
          const cam = camNow();
          for (const p of sc.life.papers.filter(q => q.model === 'crane' && q.mode === 'fly').slice(0, 4)) {
            p.p = [Math.random() < 0.5 ? -40 : cam.viewW + 40, 120, cam.scrollY + cam.viewH * (0.2 + Math.random() * 0.6)];
            p.goal = [cam.viewW * (0.15 + Math.random() * 0.7), 120, cam.scrollY + cam.viewH * (0.3 + Math.random() * 0.4)];
          }
        },
        breeze: () => { const sc = view.scene; if (sc) startBreeze(sc.life, window.innerWidth); },
        setSpeed: s => { speed = s; },
      };
    }
    let first = true;
    let shownSize = '';
    let shownShift = NaN;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!hasScene) return;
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
      lean.x += (lean.tx + (still ? 0 : Math.sin(time * 0.13) * 4) - lean.x) * ease;
      lean.y += (lean.ty + (still ? 0 : Math.cos(time * 0.11) * 3) - lean.y) * ease;
      const scroll = window.scrollY;
      const snapped = Math.floor(scroll / px) * px;
      if (snapped - scroll !== shownShift) { shownShift = snapped - scroll; canvas.style.transform = `translate3d(0, ${shownShift}px, 0)`; }
      view.draw({ viewW: w, viewH: h, scrollY: snapped, offX: lean.x, offY: lean.y, time, dt: still ? 0 : dt, pointer });
      if (first) { first = false; readyRef.current(); }
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
    };
    document.addEventListener('visibilitychange', onVisibility);
    raf = requestAnimationFrame(frame);
    if (import.meta.env.DEV) (window as unknown as { __origami: unknown }).__origami = { view, build };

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
      if (debugRef.current) debugRef.current.current = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="origami-world fixed left-0 top-0 pointer-events-none"
      style={{ zIndex: 0, imageRendering: 'pixelated' }}
    />
  );
};

export default OrigamiWorld;
