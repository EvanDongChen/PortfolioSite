import type React from 'react';
import { useEffect } from 'react';
import { usePerformance } from '../../contexts/PerformanceContext';

/** Tells an element where the cursor is over `within` it, eased, as --lx and --ly (-1 to 1), for its CSS to lean by. */
export const useLean = (ref: React.RefObject<HTMLElement | null>, within: 'itself' | 'parent' = 'itself') => {
  const { reducedMotion } = usePerformance();
  useEffect(() => {
    const el = ref.current, field = within === 'parent' ? el?.parentElement : el;
    if (!el || !field || reducedMotion) return;
    let raf = 0, x = 0, y = 0, tx = 0, ty = 0;
    const frame = () => {
      x += (tx - x) * 0.1;
      y += (ty - y) * 0.1;
      el.style.setProperty('--lx', x.toFixed(4));
      el.style.setProperty('--ly', y.toFixed(4));
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(frame) : 0;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const box = field.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) return;
      tx = Math.max(-1, Math.min(1, ((e.clientX - box.left) / box.width) * 2 - 1));
      ty = Math.max(-1, Math.min(1, ((e.clientY - box.top) / box.height) * 2 - 1));
      if (!raf) raf = requestAnimationFrame(frame);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', onMove); };
  }, [ref, within, reducedMotion]);
};
