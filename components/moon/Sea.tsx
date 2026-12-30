import React, { useEffect, useRef } from 'react';
import { usePerformance } from '../../contexts/PerformanceContext';
import { makeSea } from '../../lib/moon/sea';

/** How many canvas pixels to a CSS one, by how much the machine can take. */
const SHARPNESS = { high: 1.25, medium: 1, low: 0.6 };
/** Scrolling is followed at every frame for this long after it stops; otherwise it's drawn at the visitor's cap. */
const LIVELY_MS = 260;

interface Props {
  /** What the moon stands behind: it's drawn round the middle of this. */
  moon: React.RefObject<HTMLElement | null>;
  /** The dark hour's green. */
  dark: boolean;
}

/** The sea behind the whole page (lib/moon/sea.ts), on one canvas that stays put while the page sinks past it. */
const Sea: React.FC<Props> = ({ moon, dark }) => {
  const { tier, reducedMotion, frameRate } = usePerformance();
  const place = useRef<HTMLSpanElement>(null);
  const darkRef = useRef(dark);
  const wake = useRef<(() => void) | null>(null);
  useEffect(() => { darkRef.current = dark; wake.current?.(); }, [dark]);

  useEffect(() => {
    const host = place.current;
    if (!host) return;
    // A context can't be had twice from one canvas, so each run has its own.
    const canvas = document.createElement('canvas');
    canvas.className = 'm-sea';
    canvas.setAttribute('aria-hidden', 'true');
    const sea = makeSea(canvas, tier === 'high');
    if (!sea) return;
    host.after(canvas);

    let w = 1, h = 1, scale = 1, room = 1, raf = 0, last = 0, busy = 0, t = 40, seen = -1;
    let px = 0, py = 0, tx = 0, ty = 0, shade = darkRef.current ? 1 : 0;
    // The moon's place on the page, so scrolling needn't ask for it.
    const at = { x: 0, y: 0, r: 0 };
    const measure = () => {
      w = document.documentElement.clientWidth;
      h = window.innerHeight;
      scale = Math.min(window.devicePixelRatio || 1, SHARPNESS[tier]);
      const cw = Math.round(w * scale), ch = Math.round(h * scale);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      room = Math.max(1, document.documentElement.scrollHeight - h);
      const box = moon.current?.getBoundingClientRect();
      if (box) { at.x = box.left + box.width / 2; at.y = box.top + window.scrollY + box.height / 2; at.r = box.width / 2; }
    };
    const draw = () => {
      const scroll = window.scrollY;
      sea.draw({ w, h, scale, t, scroll, depth: Math.min(1, scroll / room), moon: { x: at.x + px * -10, y: at.y - scroll * 0.82 + py * -7, r: at.r }, px, py, dark: shade });
    };
    const step = 1000 / (tier === 'low' ? 20 : frameRate) - 4;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (window.scrollY !== seen) { seen = window.scrollY; busy = now; }
      const lively = now - busy < LIVELY_MS && tier !== 'low';
      if (now - last < (lively ? 0 : step)) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      t += dt;
      const ease = 1 - Math.exp(-dt * 5);
      px += (tx - px) * ease;
      py += (ty - py) * ease;
      const to = darkRef.current ? 1 : 0;
      shade += Math.sign(to - shade) * Math.min(Math.abs(to - shade), dt / 1.5);
      draw();
    };
    const run = () => {
      if (reducedMotion) return;
      if (!document.hidden && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
      else if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; }
    };
    // Held still, it only answers to the page being scrolled or resized.
    let asked = 0;
    const still = () => { if (!asked) asked = requestAnimationFrame(() => { asked = 0; shade = darkRef.current ? 1 : 0; draw(); }); };
    if (reducedMotion) { wake.current = still; window.addEventListener('scroll', still, { passive: true }); }

    const size = new ResizeObserver(() => { measure(); if (reducedMotion) still(); else draw(); });
    size.observe(document.documentElement);
    if (moon.current) size.observe(moon.current);
    const resized = () => { measure(); if (reducedMotion) still(); };
    window.addEventListener('resize', resized);
    const onMove = (e: PointerEvent) => { if (e.pointerType !== 'touch') { tx = (e.clientX / w) * 2 - 1; ty = (e.clientY / h) * 2 - 1; } };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('visibilitychange', run);
    measure();
    draw();
    run();

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(asked);
      size.disconnect();
      window.removeEventListener('resize', resized);
      window.removeEventListener('scroll', still);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', run);
      wake.current = null;
      canvas.remove();
      sea.gone();
    };
  }, [moon, tier, reducedMotion, frameRate]);

  return <span ref={place} hidden />;
};

export default React.memo(Sea);
