import React, { useEffect, useRef } from 'react';
import { usePerformance } from '../../contexts/PerformanceContext';
import { Env, IRIS_S, LookName, paintCut, paintEdge, paintScene } from '../../lib/golden/scenes';
import { setDensity } from '../../lib/golden/shapes';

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
/** Only what's on screen is drawn, and this much either side of it for scrolling to reveal. */
const MARGIN = 160;
/** How long an entrance or a cut lasts, when everything's flying: drawn at every frame, whatever the cap. */
const LIVELY_S = 2.2;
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
    let shown = lookRef.current, started = -1;
    // The look before, as it was when the cut away from it began.
    let before: HTMLCanvasElement | null = null;
    let onScreen = false, inView = false, raf = 0, last = 0;
    // Draw all of it next time, on screen or not.
    let whole = true, settled = false;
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
      whole = true;
      const a = anchor?.current?.getBoundingClientRect();
      ax = a ? a.left - box.left + a.width / 2 : w / 2;
      ay = a ? a.top - box.top + a.height / 2 + slant : h / 2;
      ar = (a ? a.width : Math.min(w, h)) * anchorShare;
    };

    const env = (t: number): Env => ({ w, h, t, ax, ay, ar, px, py, rings, lean: tier !== 'high' });

    const paint = (now: number, still = false) => {
      const t = still ? STILL_S : started < 0 ? 0 : (now - started) / 1000;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      setDensity(scale);
      ctx.save();
      if (!whole && !still) {
        const top = canvas.getBoundingClientRect().top;
        const from = Math.max(0, -top - MARGIN), to = Math.min(h, window.innerHeight - top + MARGIN);
        ctx.beginPath();
        ctx.rect(0, from, w, Math.max(0, to - from));
        ctx.clip();
      }
      whole = false;
      if (before && !still && t < IRIS_S) paintCut(ctx, before, shown, env(t));
      else {
        // The old look may still be showing above or below the window.
        if (before) whole = true;
        before = null;
        paintScene(ctx, shown, env(t));
      }
      if (slant) {
        // Cut off along the slant afterwards: clipping to it would slow every shape down.
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w, 0);
        ctx.lineTo(edge === 'up' ? 0 : w, slant);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        paintEdge(ctx, w, slant, edge === 'up', still ? STILL_S : started < 0 ? 0 : now / 1000, seed);
      }
      ctx.restore();
    };

    const change = (now: number) => {
      if (lookRef.current === shown) return;
      before = null;
      if (onScreen) {
        before = document.createElement('canvas');
        before.width = canvas.width;
        before.height = canvas.height;
        before.getContext('2d')?.drawImage(canvas, 0, 0);
      }
      shown = lookRef.current;
      started = now;
    };

    const step = 1000 / (tier === 'low' ? 20 : frameRate) - 4;
    const livelyStep = 1000 / (tier === 'low' ? 30 : 60) - 4;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const lively = started >= 0 && now - started < LIVELY_S * 1000;
      if (now - last < (lively ? Math.min(livelyStep, step) : step)) return;
      last = now;
      if (started < 0 && inView && !holdRef.current) started = now;
      if (settled !== !lively) { settled = !lively; whole = true; }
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
      if (!inView && entry.intersectionRatio > 0.06) { inView = true; measure(); }
      // Gone altogether: it makes its entrance again next time.
      if (!onScreen) { inView = false; started = -1; }
      run();
    }, { threshold: [0, 0.07, 0.15] });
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
