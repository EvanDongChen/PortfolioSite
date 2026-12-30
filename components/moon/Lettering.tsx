import React from 'react';

interface WordProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  text: string;
  /** Its place in the stack, which sets its angle. */
  i: number;
  on: boolean;
}

/**
 * A word of a menu. The one that's `on` is run through by a white wedge with a
 * red edge: its letters are red where the wedge is under them and black where
 * it isn't, so there's a second set of letters inside the wedge, cut off with it.
 */
export const Word: React.FC<WordProps> = ({ text, i, on, ...link }) => (
  <a {...link} className={`m-word ${on ? 'is-on' : ''}`} style={{ '--i': i } as React.CSSProperties}>
    <i className="m-wedge-edge" aria-hidden="true" />
    <span>{text}</span>
    <i className="m-wedge" data-text={text} aria-hidden="true" />
  </a>
);

/** A section's heading: huge, leaning, and running off the edge. */
export const MoonTitle: React.FC<{ title: string }> = ({ title }) => (
  <h2 className="m-title"><span>{title}</span></h2>
);

const RING = Array.from({ length: 28 }, (_, i) => (i / 28) * 360);

/** The stars that wheel round a card. */
export const StarRing: React.FC = () => (
  <svg className="m-ring" viewBox="-100 -100 200 200" aria-hidden="true">
    <circle r="99" /><circle r="84" />
    {RING.map((a, i) => <path key={a} transform={`rotate(${a}) translate(0 -91.5) scale(${i % 7 ? 0.62 : 1})`} d="M0 -6 L1.5 -1.9 L5.7 -1.9 L2.4 .8 L3.6 5 L0 2.5 L-3.6 5 L-2.4 .8 L-5.7 -1.9 L-1.5 -1.9 Z" />)}
  </svg>
);
