import React, { useEffect, useRef, useState } from 'react';

/**
 * One section of a flat page (the golden channel, the full moon, the heist).
 * It's marked `data-in` while it's on, which is what the CSS plays its
 * contents' entrances from (and again if you come back).
 */
const Scene: React.FC<{ id: string; className?: string; children: React.ReactNode }> = ({ id, className, children }) => {
  const ref = useRef<HTMLElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) setOn(false);
      // A share of the screen, not of the section: a tall one on a phone never shows much of itself.
      else if (entry.intersectionRect.height > window.innerHeight * 0.16) setOn(true);
    }, { threshold: [0, 0.05, 0.1, 0.15, 0.2, 0.3] });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return <section ref={ref} id={id} className={className} data-in={on ? '' : undefined}>{children}</section>;
};

export default Scene;
