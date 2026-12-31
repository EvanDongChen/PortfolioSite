import React, { useEffect, useRef } from 'react';
import { SkyScene, buildScene, setFoot } from '../../lib/sky/sky';
import { startEvent } from '../../lib/sky/skyEvents';
import { callDragon, threadArch } from '../../lib/sky/skyLife';
import { dropSeeds, scatterSheep } from '../../lib/sky/skyFolk';
import { callWhale, soakSheep } from '../../lib/sky/skyCritters';
import { SkyDebugActions } from './SkyDebugPanel';
import { SkyView } from '../../lib/sky/skyView';
import { usePerformance, PerformanceTier } from '../../contexts/PerformanceContext';
import { Stage, makeStage, measure } from '../../lib/stage';

// Screen pixels per art pixel; phones get a finer grid so the dragon keeps its detail.
const PIXEL_SIZE: Record<PerformanceTier, number> = { high: 4, medium: 5, low: 6 };
const pixelFor = (tier: PerformanceTier, w: number) => (w < 640 ? Math.max(3, PIXEL_SIZE[tier] - 1) : PIXEL_SIZE[tier]);
/** How far the camera leans with the pointer, in CSS pixels at the content's depth. */
const LEAN = 36;
const REBUILD_MS = 250;

const takeStage = makeStage('sky', 'sky-islands', canvas => new SkyView(canvas, PIXEL_SIZE.high), () => new Worker(new URL('../../lib/sky/skyWorker.ts', import.meta.url), { type: 'module' }));

interface SkyIslandsProps {
  onReady: () => void;
  /** Filled in with what the debug panel can do. */
  debug?: React.MutableRefObject<SkyDebugActions | null>;
}

/**
 * The sky behind the content: floating islands, clouds and a dragon, a 3D scene
 * drawn as pixel art (see lib/skyView.ts) on one fixed canvas the size of the window. The camera follows the page's
 * scroll, snapped to whole art pixels, and the canvas is nudged by what's left
 * over, so things at the content's depth scroll exactly with it and the rest
 * parallax behind. The pointer leans the camera a little, to show it's 3D.
 */
const SkyIslands: React.FC<SkyIslandsProps> = ({ onReady, debug }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const { tier, reducedMotion, frameRate } = usePerformance();
  const settings = useRef({ tier, reducedMotion, frameRate });
  settings.current = { tier, reducedMotion, frameRate };
  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  const debugRef = useRef(debug);
  debugRef.current = debug;

  useEffect(() => {
    let stage: Stage<SkyView>;
    try {
      stage = takeStage();
    } catch {
      readyRef.current();
      return;
    }
    const { canvas, view, worker, ahead } = stage;
    hostRef.current?.append(canvas);
    let built = ahead?.layout ?? measure('sky');
    let hasScene = false;
    let buildId = 0;
    // The scene takes a moment to build, so it's built in a worker where possible.
    const onMail = (e: MessageEvent<{ id: number; scene: SkyScene }>) => {
      const { id, scene } = e.data;
      if (id !== buildId) return;
      setFoot(scene, measure('sky').page);
      view.setScene(scene);
      hasScene = true;
    };
    if (worker) worker.onmessage = onMail;
    const build = () => {
      built = measure('sky');
      if (worker) worker.postMessage({ id: ++buildId, ...built });
      else { view.setScene(buildScene(built.w, built.h, built.page)); hasScene = true; }
    };
    // A scene that was started on before the page was up is here already, or on its way.
    if (ahead) ahead.mail.forEach(onMail);
    else build();

    let rebuildTimer = 0;
    const maybeRebuild = () => {
      const { w, h, page } = measure('sky');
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

    let raf = 0;
    let last = performance.now();
    let lastDraw = 0;
    let time = 0;
    let speed = 1;
    if (debugRef.current) {
      debugRef.current.current = {
        event: kind => { if (view.scene) startEvent(view.scene.events, kind); },
        callDragon: () => {
          const sc = view.scene;
          if (sc) callDragon(sc, { viewW: window.innerWidth, viewH: window.innerHeight, scrollY: window.scrollY, offX: 0, offY: 0 });
        },
        callWhale: () => {
          const sc = view.scene;
          if (sc) callWhale(sc, { viewW: window.innerWidth, viewH: window.innerHeight, scrollY: window.scrollY, offX: 0, offY: 0 });
        },
        soakSheep: () => { if (view.scene) soakSheep(view.scene); },
        scatterSheep: () => { if (view.scene) scatterSheep(view.scene); },
        dropSeeds: () => { if (view.scene) dropSeeds(view.scene); },
        threadArch: () => {
          const sc = view.scene;
          if (sc) threadArch(sc, -1, { viewW: window.innerWidth, viewH: window.innerHeight, scrollY: window.scrollY, offX: 0, offY: 0 });
        },
        setSpeed: s => { speed = s; },
      };
    }
    let first = true;
    let shownSize = '';
    let shownShift = NaN;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      // The shaders compile while the scene's being built. If they won't, the page does without it.
      try {
        if (!hasScene || !view.ready()) return;
      } catch (err) {
        if (import.meta.env.DEV) console.error(err);
        cancelAnimationFrame(raf);
        readyRef.current();
        return;
      }
      const { tier: t, reducedMotion: still, frameRate: fps } = settings.current;
      if (now - lastDraw < 1000 / fps - 2) return;
      const dt = Math.min(0.1, (now - last) / 1000) * speed;
      last = now;
      lastDraw = now;
      if (!still) time += dt;
      const w = window.innerWidth, h = window.innerHeight;
      const px = pixelFor(t, w);
      const { w: aw, h: ah } = view.resize(w, h, px);
      // Style writes only when something changed, so the page isn't restyled every frame.
      const size = `${aw * px}x${ah * px}`;
      if (size !== shownSize) { shownSize = size; canvas.style.width = `${aw * px}px`; canvas.style.height = `${ah * px}px`; }
      const ease = still ? 1 : 1 - Math.exp(-dt * 3);
      lean.x += (lean.tx + (still ? 0 : Math.sin(time * 0.13) * 6) - lean.x) * ease;
      lean.y += (lean.ty + (still ? 0 : Math.cos(time * 0.11) * 4) - lean.y) * ease;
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
    if (import.meta.env.DEV) (window as unknown as { __sky: unknown }).__sky = { view, build };

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(rebuildTimer);
      observer.disconnect();
      window.removeEventListener('resize', maybeRebuild);
      window.removeEventListener('pointermove', onPointer);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      worker?.terminate();
      view.dispose();
      canvas.remove();
      if (debugRef.current) debugRef.current.current = null;
    };
  }, []);

  return <div ref={hostRef} aria-hidden="true" />;
};

export default SkyIslands;
