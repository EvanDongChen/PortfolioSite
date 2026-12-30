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
