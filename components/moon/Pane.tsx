import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { usePerformance } from '../../contexts/PerformanceContext';
import { ROOM, Shatter, makeShatter } from '../../lib/moon/shatter';
import { Project } from '../../types';

/** The backs of the pieces: glass, and the light on it, by night and in the dark hour. */
const GLASS: [number[], number[]] = [[0.04, 0.3, 1], [0.6, 0.95, 1]];
const DARK_GLASS: [number[], number[]] = [[0.05, 0.36, 0.2], [0.8, 0.96, 0.5]];

interface Props {
  project: Project | null;
  /** Which way through the list it was reached, for the swirl. */
  turn: number;
}

/**
 * The glass in the card's frame, with a project in it. When the project
 * changes it's broken and comes back together as the next (lib/moon/shatter.ts):
 * the picture proper steps aside for the canvas while that goes on.
 */
const Pane: React.FC<Props> = ({ project, turn }) => {
  const { reducedMotion } = usePerformance();
  const picture = useRef<HTMLImageElement>(null), stage = useRef<HTMLSpanElement>(null);
  const glass = useRef<{ canvas: HTMLCanvasElement; shatter: Shatter } | null>(null);
  const shown = useRef(project);
  const way = useRef(turn);
  way.current = turn;

  // Made ready once the section's near, so the first blow isn't held up by it.
  useEffect(() => {
    const host = stage.current;
    if (!host || reducedMotion) return;
    const ready = () => {
      if (glass.current) return;
      const canvas = document.createElement('canvas');
      const shatter = makeShatter(canvas);
      if (!shatter) return;
      canvas.className = 'm-shards';
      canvas.style.inset = `${-ROOM.y * 50}% ${-ROOM.x * 50}%`;
      host.append(canvas);
      glass.current = { canvas, shatter };
    };
    const near = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { near.disconnect(); ready(); } }, { rootMargin: '60% 0px' });
    near.observe(host);
    return () => {
      near.disconnect();
      glass.current?.shatter.gone();
      glass.current?.canvas.remove();
      glass.current = null;
    };
  }, [reducedMotion]);

  useLayoutEffect(() => {
    const img = picture.current;
    if (!img || !project || project === shown.current) return;
    const next = new Image();
    next.src = project.image;
    let gone = false;
    next.decode().catch(() => undefined).then(() => {
      if (gone) return;
      const { canvas, shatter } = glass.current ?? {}, from = shown.current;
      shown.current = project;
      if (!canvas || !shatter || !from || !img.offsetWidth) { img.src = project.image; img.style.opacity = ''; return; }
      const before = new Image();
      before.src = from.image;
      before.decode().catch(() => undefined).then(() => {
        if (gone) return;
        canvas.style.opacity = '1';
        img.style.opacity = '0';
        img.src = project.image;
        shatter.go(before, next, img.offsetWidth, img.offsetHeight, way.current, document.documentElement.classList.contains('dark-hour') ? DARK_GLASS : GLASS, () => {
          img.style.opacity = '';
          // One more frame with both up, so there's no gap between them.
          requestAnimationFrame(() => { if (!gone) canvas.style.opacity = '0'; });
        });
      });
    });
    return () => { gone = true; };
  }, [project]);

  return (
    <span ref={stage} className="m-pane">
      {/* Its src is set by hand once there's a change, so React must only ever give it the first. */}
      <img ref={picture} src={useRef(project?.image).current} alt="" draggable={false} />
    </span>
  );
};

export default React.memo(Pane);
