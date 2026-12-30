import React, { useEffect, useRef } from 'react';
import { usePerformance } from '../../contexts/PerformanceContext';
import { DAY, EYE, SETS, SetName, View } from '../../lib/heist/sets';

interface Props {
  set: SetName;
  /** What it's all behind: found inside the section, its middle and size are given to the painter. */
  behind?: string;
  /** Whether the third eye's open. */
  eye: boolean;
}

/**
 * A section's set (lib/heist/sets.ts), drawn only while there's some of it to
 * see. With something to be `behind`, its canvas is as tall as the section and
 * goes with it; without, it's the size of the window and stays put while the
 * section goes by over it.
 */
const Backdrop: React.FC<Props> = ({ set, behind, eye }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { tier, reducedMotion } = usePerformance();
  useEffect(() => {
    const el = canvas.current, ctx = el?.getContext('2d', { alpha: false });
    const section = el?.closest('section');
    if (!el || !ctx || !section) return;
    const paint = SETS[set], ink = eye ? EYE : DAY;
    const sharp = tier === 'high' ? Math.min(1.5, window.devicePixelRatio || 1) : 1;
    const gap = 1000 / (tier === 'low' ? 12 : 24) - 4;
    const view: View = { w: 0, h: 0, t: 0, x: 0, y: 0, r: 0 };
    let raf = 0, last = 0, on = false, stale = true;

    const measure = () => {
      stale = false;
      const box = el.getBoundingClientRect();
      view.w = el.offsetWidth;
      view.h = el.offsetHeight;
      const width = Math.round(view.w * sharp), height = Math.round(view.h * sharp);
      if (el.width !== width || el.height !== height) { el.width = width; el.height = height; }
      const at = behind ? section.querySelector<HTMLElement>(behind) : null;
      if (at) {
        const b = at.getBoundingClientRect();
        Object.assign(view, { x: b.left - box.left + b.width / 2, y: b.top - box.top + b.height / 2, r: b.width / 2 });
      } else Object.assign(view, { x: view.w / 2, y: view.h / 2, r: Math.min(view.w, view.h) / 3 });
    };
    const draw = () => {
      if (stale) measure();
      ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
      paint(ctx, view, ink);
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < gap) return;
      // Its own time, that waits while nobody's watching.
      view.t += Math.min(0.1, (now - last) / 1000);
      last = now;
      draw();
    };
    const go = () => {
      cancelAnimationFrame(raf);
      if (!on || document.hidden) return;
      if (reducedMotion) { draw(); return; }
      last = performance.now();
      raf = requestAnimationFrame(frame);
      draw();
    };
    const seen = new IntersectionObserver(([entry]) => { on = entry.isIntersecting; go(); }, { rootMargin: '10% 0px' });
    seen.observe(section);
    const resized = new ResizeObserver(() => { stale = true; if (on) draw(); });
    resized.observe(el);
    if (behind) { const at = section.querySelector(behind); if (at) resized.observe(at); }
    document.addEventListener('visibilitychange', go);
    return () => { cancelAnimationFrame(raf); seen.disconnect(); resized.disconnect(); document.removeEventListener('visibilitychange', go); };
  }, [set, behind, eye, tier, reducedMotion]);
  return <span className="h-set" aria-hidden="true"><canvas ref={canvas} className={behind ? 'is-whole' : undefined} /></span>;
};

export default React.memo(Backdrop);
