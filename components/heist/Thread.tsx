import React, { useLayoutEffect, useRef } from 'react';

/**
 * The black line that runs down a chat, zigzagging past every message from one
 * sender's picture to the next. It's traced over wherever the page has put
 * them (`data-stop`, in order), so it follows any layout.
 */
const Thread: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => {
  const box = useRef<HTMLDivElement>(null), line = useRef<SVGPolygonElement>(null), edge = useRef<SVGPolygonElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const trace = () => {
      const from = el.getBoundingClientRect();
      const at = [...el.querySelectorAll<HTMLElement>('[data-stop]')].map((stop, i) => {
        const b = stop.getBoundingClientRect(), side = stop.dataset.stop;
        const x = side === 'middle' ? b.left + b.width / 2 : side === 'left' ? b.left + (i % 2 ? 2 : -20) : b.right + (i % 2 ? -2 : 20);
        return { x: x - from.left, y: b.top - from.top + b.height / 2, wide: i % 3 ? 5 + (i % 2) * 4 : 13 };
      });
      // A ribbon: down one side of the stops and back up the other, wider at some than at others.
      const side = (way: number, more: number) => at.map(({ x, y, wide }, i) => {
        const before = at[Math.max(0, i - 1)], after = at[Math.min(at.length - 1, i + 1)];
        const dx = after.x - before.x, dy = after.y - before.y, long = Math.hypot(dx, dy) || 1, out = (way * (wide + more)) / long;
        return `${(x + dy * out).toFixed(1)},${(y - dx * out).toFixed(1)}`;
      });
      line.current?.setAttribute('points', [...side(-1, 0), ...side(1, 0).reverse()].join(' '));
      edge.current?.setAttribute('points', [...side(-1, 4), ...side(1, 4).reverse()].join(' '));
    };
    const watch = new ResizeObserver(trace);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={box} className={`h-thread ${className}`}>
      <svg className="h-thread-line" aria-hidden="true"><polygon ref={edge} /><polygon ref={line} /></svg>
      {children}
    </div>
  );
};

export default Thread;
