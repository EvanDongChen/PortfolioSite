import React, { useEffect, useRef } from 'react';
import { usePerformance } from '../../contexts/PerformanceContext';
import { DAY, EYE, SetName, View, makePainter } from '../../lib/heist/sets';

/** Where a section's set goes. With something to be `behind`, it's drawn round the middle of that. */
export const SetPlace: React.FC<{ set: SetName; behind?: string }> = ({ set, behind }) => <span className="h-set" data-set={set} data-behind={behind} aria-hidden="true" />;

/** How many canvas pixels to a CSS one, at most, and how many times a second they're painted, by how much the machine can take. */
const SHARPNESS = { high: 1.25, medium: 1, low: 0.75 };
const RATE = { high: 60, medium: 30, low: 30 };
/** How far outside the window they're painted, in CSS pixels, for when the page gets ahead of them. */
const SPARE = 160;

/**
 * The sets behind the sections (lib/heist/sets.ts), on two canvases that are
 * made once, behind the page's curtain, and handed from section to section: the
 * window never has more than two in it. Making one, or changing its size, holds
 * the page up, so neither happens while anybody's scrolling.
 *
 * A set drawn round something goes by with its section. One that isn't stays put
 * in the window while the section goes over it, however long that is.
 */
const Backdrops: React.FC<{ eye: boolean }> = ({ eye }) => {
  const mark = useRef<HTMLSpanElement>(null);
  const { tier, reducedMotion } = usePerformance();
  const how = useRef({ eye, tier, reducedMotion });
  const changed = useRef<(() => void) | null>(null);
  useEffect(() => { how.current = { eye, tier, reducedMotion }; changed.current?.(); }, [eye, tier, reducedMotion]);

  useEffect(() => {
    const main = mark.current?.parentElement;
    if (!main) return;
    const places = [...main.querySelectorAll<HTMLElement>('[data-set]')].map(el => ({
      el, name: el.dataset.set as SetName, thing: el.dataset.behind ? el.parentElement!.querySelector<HTMLElement>(el.dataset.behind) : null,
      top: 0, w: 0, h: 0, x: 0, y: 0, r: 0, t: 0,
    }));
    // A context can't be had twice from one canvas, so each run has its own.
    const sheets = [0, 1].map(() => {
      const canvas = document.createElement('canvas'), frame = document.createElement('i');
      frame.append(canvas);
      const sheet = { canvas, frame, painter: makePainter(canvas), on: -1 };
      // The graphics card can drop everything it holds, after a sleep say, and wants it all again.
      canvas.addEventListener('webglcontextlost', event => event.preventDefault());
      canvas.addEventListener('webglcontextrestored', () => { sheet.painter = makePainter(canvas); scrolled(); });
      return sheet;
    });
    let scale = 1, wide = 0, high = 0, tall = 0, raf = 0, last = 0, stale = true;

    const measure = () => {
      stale = false;
      const w = document.documentElement.clientWidth, down = window.scrollY, sharp = Math.min(window.devicePixelRatio || 1, SHARPNESS[how.current.tier]);
      high = window.innerHeight;
      let most = high;
      for (const p of places) {
        const box = p.el.getBoundingClientRect(), b = p.thing?.getBoundingClientRect();
        p.top = box.top + down;
        p.w = box.width;
        p.h = b ? box.height : high;
        most = Math.max(most, p.h);
        Object.assign(p, b ? { x: b.left - box.left + b.width / 2, y: b.top - box.top + b.height / 2, r: b.width / 2 } : { x: p.w / 2, y: p.h / 2, r: Math.min(p.w, p.h) / 3 });
      }
      // With a little over, so a section that grows by a line or two still fits.
      if (w !== wide || sharp !== scale || most > tall) {
        wide = w; scale = sharp; tall = Math.ceil(most / 120 + 0.5) * 120;
        for (const { canvas } of sheets) {
          canvas.width = Math.round(w * scale); canvas.height = Math.round(tall * scale);
          canvas.style.width = `${w}px`; canvas.style.height = `${tall}px`;
        }
      }
      for (const sheet of sheets) sheet.on = -1;
    };
    const draw = (dt: number) => {
      if (stale) measure();
      const down = window.scrollY;
      sheets.forEach((sheet, n) => {
        // Every other section's is on this one: whichever has the most in the window, or is about to come into it.
        let i = -1, most = -80;
        for (let j = n; j < places.length; j += 2) {
          const seen = Math.min(down + high, places[j + 1]?.top ?? Infinity) - Math.max(down, places[j].top);
          if (seen > most) { most = seen; i = j; }
        }
        if (i < 0 || (most < 1 && sheet.on === i) || !sheet.painter?.ready()) return;
        const p = places[i], off = p.thing ? down - p.top : 0;
        if (sheet.on !== i) {
          sheet.on = i;
          sheet.frame.style.height = `${p.h}px`;
          p.el.append(sheet.frame);
        }
        p.t += dt;
        const view: View = { w: p.w, h: p.h, scale, t: p.t, x: p.x, y: p.y, r: p.r };
        sheet.painter.draw(p.name, view, [Math.max(0, off - SPARE), Math.min(p.h, off + high + SPARE)], how.current.eye ? EYE : DAY);
      });
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 1000 / RATE[how.current.tier] - 4) return;
      // Their own time, that waits while nobody's watching.
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      draw(dt);
    };
    // Held still, they only answer to the page being scrolled or resized.
    const once = () => { raf = 0; if (sheets.some(s => s.painter && !s.painter.ready())) raf = requestAnimationFrame(once); else draw(0); };
    const go = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = performance.now();
      if (!document.hidden) raf = requestAnimationFrame(how.current.reducedMotion ? once : frame);
    };
    const scrolled = () => { if (how.current.reducedMotion && !raf) go(); };
    const resized = () => { stale = true; scrolled(); };
    const watch = new ResizeObserver(resized);
    for (const p of places) { watch.observe(p.el); if (p.thing) watch.observe(p.thing); }
    window.addEventListener('resize', resized);
    window.addEventListener('scroll', scrolled, { passive: true });
    document.addEventListener('visibilitychange', go);
    changed.current = () => { stale = true; go(); };
    measure();
    go();
    return () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      window.removeEventListener('resize', resized);
      window.removeEventListener('scroll', scrolled);
      document.removeEventListener('visibilitychange', go);
      changed.current = null;
      for (const { frame: el, painter } of sheets) { el.remove(); painter?.gone(); }
    };
  }, []);
  return <span ref={mark} hidden />;
};

export default React.memo(Backdrops);
