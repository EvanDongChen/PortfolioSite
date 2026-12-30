import React, { useMemo } from 'react';

/** Where each face's baseline sits in a line one em tall. */
const BASELINE = { title: 0.86, plate: 0.8 };

interface InkProps {
  text: string;
  /** The logo's face, or the name plates'. */
  face?: keyof typeof BASELINE;
  /** How much bigger the first letter is than the last (1 is even). */
  taper?: number;
  className?: string;
}

/**
 * Lettering cut out like a sticker: a white or coloured fill on a thick black
 * rim, on a coloured one, on another black one. The real text lays it out
 * (and is what's read and copied); an SVG laid over it draws the rims, since
 * only SVG rounds a stroke's corners. Colours and widths come from CSS.
 */
export const Ink: React.FC<InkProps> = ({ text, face = 'plate', taper = 1, className = '' }) => {
  const letters = useMemo(() => {
    const all = [...text];
    return all.map((ch, i) => ({ ch, size: taper === 1 ? 1 : taper + (1 - taper) * (i / Math.max(1, all.length - 1)) }));
  }, [text, taper]);
  const spans = (Tag: 'span' | 'tspan') => (taper === 1 ? text : letters.map(({ ch, size }, i) => (
    Tag === 'span'
      ? <span key={i} style={{ fontSize: `${size}em` }}>{ch}</span>
      : <tspan key={i} style={{ fontSize: `${size}em` }}>{ch}</tspan>
  )));
  // The biggest letter sets the line's baseline.
  const y = `${BASELINE[face] * Math.max(1, taper)}em`;
  return (
    <span className={`g-ink g-ink-${face} ${className}`}>
      <span className="g-ink-text">{spans('span')}</span>
      <svg className="g-ink-art" aria-hidden="true">
        <text className="g-ink-rim3" y={y} xmlSpace="preserve">{spans('tspan')}</text>
        <text className="g-ink-rim2" y={y} xmlSpace="preserve">{spans('tspan')}</text>
        <text className="g-ink-depth" y={y} xmlSpace="preserve">{spans('tspan')}</text>
        <text className="g-ink-rim1" y={y} xmlSpace="preserve">{spans('tspan')}</text>
        <text className="g-ink-fill" y={y} xmlSpace="preserve">{spans('tspan')}</text>
      </svg>
    </span>
  );
};

/** The black shard slashed behind a name plate, with a scribbled loop off its end. */
const Slash: React.FC = () => (
  <svg className="g-plate-slash" viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true">
    <path d="M6 128 L150 96 L132 70 L372 46 L356 26 L598 12 L402 62 L420 84 L176 112 L190 134 Z" />
    <path className="g-plate-loop" d="M60 118 C-20 140 -4 162 110 146 C230 130 330 96 300 92 C250 88 40 126 26 146" />
  </svg>
);

/** A name slammed down at an angle on its shard, each letter a little smaller than the last. */
export const NamePlate: React.FC<{ text: string; className?: string }> = ({ text, className = '' }) => (
  <span className={`g-plate ${className}`} style={{ '--len': Math.max(12, text.length) } as React.CSSProperties}>
    <Slash />
    <Ink text={text} taper={text.length > 6 ? 1.34 : 1.1} />
  </span>
);

/** A section's heading: the logo's lettering, with its programme name on a strip of tape. */
export const SceneTitle: React.FC<{ title: string; tape: string }> = ({ title, tape }) => (
  <div className="g-title">
    <h2><Ink text={title} face="title" /></h2>
    <span className="g-title-tape" aria-hidden="true">{tape}</span>
  </div>
);
