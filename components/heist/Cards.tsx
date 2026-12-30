import React, { useLayoutEffect, useRef, useState } from 'react';
import { usePerformance } from '../../contexts/PerformanceContext';
import { numberOf } from '../../lib/projectBrowser';
import { Project } from '../../types';
import { starPoints } from './Paper';

const OUTLINE = 'M65 2 L84 20 L78 40 L80 128 L122 116 L128 140 L88 156 L86 262 L65 328 L44 262 L42 156 L2 140 L8 116 L50 128 L52 40 L46 20 Z';
/** The dagger, point down: its point's at the foot of the drawing, in the card. */
const Dagger: React.FC = () => (
  <svg viewBox="0 0 130 330" aria-hidden="true">
    <path className="h-dg-edge" d={OUTLINE} />
    <path className="h-dg-light" d="M50 156 L65 160 V310 L50 260 Z" />
    <path className="h-dg-shade" d="M80 156 L65 160 V310 L80 260 Z" />
    <path className="h-dg-light" d="M12 122 L58 137 L65 132 L72 137 L118 122 L122 137 L72 152 L65 146 L58 152 L8 137 Z" />
    <path className="h-dg-red" d="M58 44 L72 38 V54 L58 60 Z M58 68 L72 62 V78 L58 84 Z M58 92 L72 86 V102 L58 108 Z M58 116 L72 110 V124 L58 130 Z" />
    <polygon className="h-dg-gold" points={starPoints(12)} transform="translate(65 21)" />
  </svg>
);

interface Pinned { project: Project; n: number; way: number }
/** How crooked each card in turn goes up. */
const TILTS = [-3.5, 2.6, -5, 3.8, -2.2, 4.6, -4.2];
/** How many go on hanging under the last; the next one after that is on its way out. */
const KEEP = 2;
/** When the dagger hits, in ms: keep it in step with h-stab. */
const HIT = 330;

interface Props {
  project: Project | null;
  /** Which way through the list it was reached: the side its card's thrown from. */
  turn: number;
}

/**
 * The projects as calling cards. Picking one throws its card at the wall and a
 * dagger after it, over the last couple, which stay where they were pinned.
 */
const Cards: React.FC<Props> = ({ project, turn }) => {
  const { reducedMotion } = usePerformance();
  const wall = useRef<HTMLDivElement>(null);
  const [pile, setPile] = useState<Pinned[]>(() => (project ? [{ project, n: 0, way: 1 }] : []));
  const top = pile[pile.length - 1];
  if (project && project !== top?.project) setPile([...pile.slice(-KEEP - 1), { project, n: (top?.n ?? -1) + 1, way: turn || 1 }]);

  // The whole wall feels it.
  const n = top?.n ?? 0;
  useLayoutEffect(() => {
    if (!n || reducedMotion) return;
    const shake = wall.current?.animate?.([{ translate: '0 0' }, { translate: '-7px 11px' }, { translate: '6px -6px' }, { translate: '-3px 3px' }, { translate: '0 0' }], { delay: HIT, duration: 190, easing: 'steps(5)' });
    return () => shake?.cancel();
  }, [n, reducedMotion]);

  return (
    <div ref={wall} className={`h-pile ${project ? '' : 'is-empty'}`}>
      {pile.map((card, i) => {
        const age = pile.length - 1 - i;
        return (
          <div
            key={card.n}
            className={`h-card ${age > KEEP ? 'is-leaving' : ''} ${card.n ? 'is-thrown' : ''}`}
            style={{ '--tilt': `${TILTS[card.n % TILTS.length]}deg`, '--age': age, '--way': card.way } as React.CSSProperties}
          >
            <img src={card.project.image} alt="" draggable={false} decoding="sync" />
            <b className="h-card-number">{String(numberOf(card.project)).padStart(2, '0')}</b>
            {card.project.featured && !age && <i className="h-card-star" role="img" aria-label="Featured" />}
          </div>
        );
      })}
      {project && (
        <span key={n} className={`h-stab ${n ? 'is-thrown' : ''}`} aria-hidden="true">
          <svg className="h-crack" viewBox="-100 -100 200 200"><polygon points="0,-22 18,-90 16,-20 82,-46 26,-4 96,28 22,14 38,84 6,22 -30,92 -14,18 -88,40 -24,4 -94,-30 -18,-12 -40,-76" /></svg>
          <i className="h-dagger h-dagger-shadow"><svg viewBox="0 0 130 330"><path d={OUTLINE} /></svg></i>
          <i className="h-dagger"><Dagger /></i>
        </span>
      )}
    </div>
  );
};

export default React.memo(Cards);
