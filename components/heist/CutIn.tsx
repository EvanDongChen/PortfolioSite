import React, { useEffect, useRef } from 'react';
import { usePerformance } from '../../contexts/PerformanceContext';
import { goTo } from '../../lib/sections';

export const EYES = `${import.meta.env.BASE_URL}images/portraits/eyes-heist.webp`;

let play: ((id: string) => void) | null = null;

/** Goes to a section by way of the cut-in, if it can. */
export const cutTo = (e: React.MouseEvent, id: string) => {
  if (!play) { goTo(e, id); return; }
  e.preventDefault();
  play(id);
};

const MS = 860;
/** Crosses the screen, stopping in the middle: in from one side by `there`, off the other from `off`. */
const cross = (from: string, to: string, start: number, there: number, off: number, end: number): Keyframe[] => [
  { translate: from, offset: 0 },
  { translate: from, offset: start, easing: 'cubic-bezier(0.15, 0.9, 0.3, 1)' },
  { translate: '0 0', offset: there },
  { translate: '0 0', offset: off, easing: 'cubic-bezier(0.7, 0, 0.9, 0.4)' },
  { translate: to, offset: end },
  { translate: to, offset: 1 },
];
const MOVES: Keyframe[][] = [
  cross('-190vw 0', '190vw 0', 0, 0.26, 0.62, 0.98),
  cross('-190vw 0', '190vw 0', 0.07, 0.33, 0.56, 0.9),
  cross('150vw -21vw', '-150vw 21vw', 0.12, 0.36, 0.55, 0.86),
];

/**
 * What a menu cuts to on its way somewhere: a pair of eyes on a slanting strip,
 * over sheets that cover the page while it jumps.
 */
const CutIn: React.FC = () => {
  const { reducedMotion } = usePerformance();
  const over = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = over.current;
    if (!el?.animate || reducedMotion) return;
    let timer = 0;
    const img = new Image();
    img.src = EYES;
    img.decode().catch(() => undefined);
    play = id => {
      window.clearTimeout(timer);
      el.style.display = 'block';
      const runs = [...el.children].map((piece, i) => piece.animate(MOVES[i], { duration: MS, fill: 'both' }));
      timer = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'instant', block: 'start' }), MS * 0.42);
      runs[0].onfinish = () => { el.style.display = ''; runs.forEach(run => run.cancel()); };
    };
    return () => { play = null; window.clearTimeout(timer); };
  }, [reducedMotion]);
  return (
    <div ref={over} className="h-cutin" aria-hidden="true">
      <i className="h-cutin-red" />
      <i className="h-cutin-black" />
      <span className="h-cutin-eyes"><img src={EYES} alt="" draggable={false} /></span>
    </div>
  );
};

export default React.memo(CutIn);
