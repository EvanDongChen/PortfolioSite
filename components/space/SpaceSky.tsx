import React, { useEffect, useRef } from 'react';
import { FIRST_SCREEN_PAD, SpaceScene, buildScene } from '../../lib/space/space';
import { startEvent } from '../../lib/space/spaceEvents';
import { SpaceDebugActions } from './SpaceDebugPanel';
import { SpaceView } from '../../lib/space/spaceView';
import { usePerformance, PerformanceTier } from '../../contexts/PerformanceContext';
import { Stage, makeStage, measure } from '../../lib/stage';

// Screen pixels per art pixel; phones get a finer grid so planets keep their detail.
const PIXEL_SIZE: Record<PerformanceTier, number> = { high: 4, medium: 5, low: 6 };
const pixelFor = (tier: PerformanceTier, w: number) => (w < 640 ? Math.max(3, PIXEL_SIZE[tier] - 1) : PIXEL_SIZE[tier]);
/** How far the camera leans with the pointer, in CSS pixels at the content's depth. */
const LEAN = 36;
const REBUILD_MS = 250;

const takeStage = makeStage('space', 'space-sky', canvas => new SpaceView(canvas, PIXEL_SIZE.high), () => new Worker(new URL('../../lib/space/spaceWorker.ts', import.meta.url), { type: 'module' }));

interface SpaceSkyProps {
  onReady: () => void;
  /** Filled in with what the debug panel can do. */
  debug?: React.MutableRefObject<SpaceDebugActions | null>;
}

/**
 * Space behind the content: a 3D scene drawn as pixel art (see lib/spaceView.ts)
 * on one fixed canvas the size of the window. The camera follows the page's
 * scroll, snapped to whole art pixels, and the canvas is nudged by what's left
 * over, so things at the content's depth scroll exactly with it and the rest
 * parallax behind. The pointer leans the camera a little, to show it's 3D.
 */
const SpaceSky: React.FC<SpaceSkyProps> = ({ onReady, debug }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const { tier, reducedMotion, frameRate } = usePerformance();
  const settings = useRef({ tier, reducedMotion, frameRate });
  settings.current = { tier, reducedMotion, frameRate };
  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  const debugRef = useRef(debug);
  debugRef.current = debug;

  useEffect(() => {
    let stage: Stage<SpaceView>;
    try {
      stage = takeStage();
    } catch {
      readyRef.current();
      return;
    }
    const { canvas, view, worker, ahead } = stage;
    hostRef.current?.append(canvas);
    let built = ahead?.layout ?? measure('space');
    let hasScene = false;
    let buildId = 0;
    // The scene takes a moment to build, so it's built in a worker where possible.
    // The first screen's part goes up as soon as it's built. A scene that takes over from
    // another, or that's opened further down the page, waits until all of it's there.
    let waiting: SpaceScene | null = null;
    const onMail = (e: MessageEvent<{ id: number; scene?: SpaceScene; more?: Float32Array }>) => {
      const { id, scene, more } = e.data;
      if (id !== buildId) return;
      if (scene && (hasScene || window.scrollY > FIRST_SCREEN_PAD)) { waiting = scene; return; }
      const show = scene ?? waiting;
      if (show) { view.setScene(show); hasScene = true; waiting = null; }
      if (more) view.addSolid(more);
    };
    if (worker) worker.onmessage = onMail;
    const build = () => {
      built = measure('space');
      if (worker) worker.postMessage({ id: ++buildId, ...built });
      else { view.setScene(buildScene(built.w, built.h, built.page)); hasScene = true; }
    };
    // A scene that was started on before the page was up is here already, or on its way.
    if (ahead) ahead.mail.forEach(onMail);
    else build();

    let rebuildTimer = 0;
    const maybeRebuild = () => {
      const { w, h, page } = measure('space');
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
    let time = 40; // start part-way in, so orbits and the comet are already somewhere interesting
    let speed = 1;
    if (debugRef.current) {
      debugRef.current.current = {
        event: kind => { if (view.scene) startEvent(view.scene.events, kind); },
        goTo: kind => {
          const sc = view.scene;
          if (!sc) return;
          const i = sc.bodies.findIndex(b => b.kind === (kind === 'colony' ? 'rock' : kind));
          const c = sc.centres?.[i];
          if (c) window.scrollTo({ top: c[1] - window.innerHeight / 2, behavior: 'smooth' });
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
    if (import.meta.env.DEV) (window as unknown as { __space: unknown }).__space = { view, build };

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

export default SpaceSky;
