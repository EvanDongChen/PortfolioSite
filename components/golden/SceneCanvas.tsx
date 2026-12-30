import React, { useEffect, useRef } from 'react';
import { usePerformance } from '../../contexts/PerformanceContext';
import { Env, IRIS_S, LookName, paintCut, paintEdge, paintScene } from '../../lib/golden/scenes';

interface Props {
  look: LookName;
  /** What the rings gather behind; the middle of the scene if not given. */
  anchor?: React.RefObject<HTMLElement | null>;
  /** The rings' radius, as a share of the anchor's width. */
  anchorShare?: number;
  rings?: boolean;
  /** Cuts the top on a slant with a strip of stripes along it, rising to the right or falling. */
  edge?: 'up' | 'down';
  seed?: number;
  /** Waits, bare, before making its entrance. */
  hold?: boolean;
}

/** The most pixels one scene draws, whatever the screen. */
const MAX_PIXELS = 3.2e6;
/** Showing less of itself than this share of the window, a scene draws every other frame. */
const SLIVER = 0.45;
/** Where a still frame is taken for reduced motion: everything has popped in by then. */
const STILL_S = 6;

/** How much of the section shows above its top edge, for the slant. */
export const slantFor = (width: number) => Math.round(Math.min(92, width * 0.075));

// One pointer for every scene, eased as they draw.
const pointer = { x: 0, y: 0 };
let listening = 0;
const onMove = (e: PointerEvent) => {
  if (e.pointerType === 'touch') return;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
};

/**
 * A section's backdrop, filling its (positioned) parent. It plays its entrance
 * each time the section comes into view, cuts through a star when its look
 * changes, and only draws while it's on screen.
 */
const SceneCanvas: React.FC<Props> = ({ look, anchor, anchorShare = 0.6, rings = false, edge, seed = 0, hold = false }) => {
  const { tier, reducedMotion, frameRate } = usePerformance();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lookRef = useRef(look);
  const holdRef = useRef(hold);
  holdRef.current = hold;
  const redraw = useRef<(() => void) | null>(null);

  useEffect(() => {
    lookRef.current = look;
    redraw.current?.();
  }, [look]);

  useEffect(() => {
    const canvas = canvasRef.current, parent = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !parent || !ctx) return;

    let w = 0, h = 0, slant = 0, scale = 1;
    let ax = 0, ay = 0, ar = 0;
    let shown = lookRef.current, before: LookName | null = null;
    let started = -1, beforeStarted = 0;
    let onScreen = false, inView = false, sliver = false, raf = 0, last = 0;
    let px = 0, py = 0;

    const measure = () => {
      const box = parent.getBoundingClientRect();
      w = Math.max(1, Math.round(box.width));
      slant = edge ? slantFor(w) : 0;
      h = Math.max(1, Math.round(box.height) + slant);
      const cap = tier === 'high' ? 2 : tier === 'medium' ? 1.6 : 1;
      scale = Math.min(window.devicePixelRatio || 1, cap, Math.sqrt(MAX_PIXELS / (w * h)));
      canvas.style.top = `${-slant}px`;
      canvas.style.height = `${h}px`;
      const cw = Math.round(w * scale), ch = Math.round(h * scale);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      const a = anchor?.current?.getBoundingClientRect();
      ax = a ? a.left - box.left + a.width / 2 : w / 2;
      ay = a ? a.top - box.top + a.height / 2 + slant : h / 2;
      ar = (a ? a.width : Math.min(w, h)) * anchorShare;
    };

    const env = (t: number): Env => ({ w, h, t, ax, ay, ar, px, py, rings, lean: tier !== 'high' });

    const paint = (now: number, still = false) => {
      const t = still ? STILL_S : started < 0 ? 0 : (now - started) / 1000;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      if (slant) {
        ctx.clearRect(0, 0, w, slant + 2);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, edge === 'up' ? slant : 0);
        ctx.lineTo(w, edge === 'up' ? 0 : slant);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.clip();
      }
      if (before && !still && t < IRIS_S) paintCut(ctx, before, shown, env((now - beforeStarted) / 1000), env(t));
      else { before = null; paintScene(ctx, shown, env(t)); }
      if (slant) {
        ctx.restore();
        paintEdge(ctx, w, slant, edge === 'up', still ? STILL_S : started < 0 ? 0 : now / 1000, seed);
      }
    };

    const change = (now: number) => {
      if (lookRef.current === shown) return;
      before = shown;
      beforeStarted = started < 0 ? now : started;
      shown = lookRef.current;
      started = now;
    };

    const step = 1000 / (tier === 'low' ? 20 : frameRate) - 4;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < (sliver ? step * 2 + 4 : step)) return;
      last = now;
      if (started < 0 && inView && !holdRef.current) started = now;
      change(now);
      px += (pointer.x - px) * 0.12;
      py += (pointer.y - py) * 0.12;
      paint(now);
    };
    const run = () => {
      const go = onScreen && !document.hidden && !reducedMotion;
      if (go && !raf) raf = requestAnimationFrame(frame);
      else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
    };

    const still = () => { change(0); before = null; paint(0, true); };
    redraw.current = reducedMotion ? still : null;

    const size = new ResizeObserver(() => { measure(); if (reducedMotion) still(); else paint(performance.now()); });
    size.observe(parent);
    if (anchor?.current) size.observe(anchor.current);
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sliver = entry.intersectionRect.height < window.innerHeight * SLIVER;
      if (!inView && entry.intersectionRatio > 0.06) { inView = true; measure(); }
      // Gone altogether: it makes its entrance again next time.
      if (!onScreen) { inView = false; started = -1; }
      run();
    }, { threshold: [0, 0.07, 0.15, 0.25, 0.35, 0.45, 0.55, 0.7] });
    seen.observe(canvas);
    document.addEventListener('visibilitychange', run);
    if (listening++ === 0) window.addEventListener('pointermove', onMove, { passive: true });
    // Lettering settling can move the anchor.
    document.fonts?.ready.then(() => { measure(); if (reducedMotion) still(); });

    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      seen.disconnect();
      document.removeEventListener('visibilitychange', run);
      if (--listening === 0) window.removeEventListener('pointermove', onMove);
      redraw.current = null;
    };
  }, [anchor, anchorShare, rings, edge, seed, tier, reducedMotion, frameRate]);

  return <canvas ref={canvasRef} className="g-scene" aria-hidden="true" />;
};

export default React.memo(SceneCanvas);
