import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { usePerformance } from '../../contexts/PerformanceContext';
import { ROOM, Shatter, makeShatter, readyPicture } from '../../lib/moon/shatter';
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
      // Its size as well as its place: left to itself it would be as big as its pixels.
      Object.assign(canvas.style, { left: `${-ROOM.x * 50}%`, top: `${-ROOM.y * 50}%`, width: `${100 + ROOM.x * 100}%`, height: `${100 + ROOM.y * 100}%` });
      host.append(canvas);
      glass.current = { canvas, shatter };
      if (shown.current) readyPicture(shown.current.image);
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
    let gone = false;
    const from = shown.current;
    Promise.all([from && readyPicture(from.image), readyPicture(project.image)]).then(([before, after]) => {
      if (gone) return;
      shown.current = project;
      const { canvas, shatter } = glass.current ?? {};
      if (!canvas || !shatter || !before || !after || !img.offsetWidth) { img.src = project.image; img.style.opacity = ''; return; }
      canvas.style.opacity = '1';
      img.style.opacity = '0';
      img.src = project.image;
      shatter.go(before, after, img.offsetWidth, img.offsetHeight, way.current, document.documentElement.classList.contains('dark-hour') ? DARK_GLASS : GLASS, () => {
        img.style.opacity = '';
        // One more frame with both up, so there's no gap between them.
        requestAnimationFrame(() => { if (!gone) canvas.style.opacity = '0'; });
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
