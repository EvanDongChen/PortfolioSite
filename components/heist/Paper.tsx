import React from 'react';

/** The flat things the heist's sets are made of. */

/** A five-pointed star round the origin, `r` to its points. */
export const starPoints = (r: number, waist = 0.48) => Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * waist : r;
  return `${(Math.cos(a) * d).toFixed(2)},${(Math.sin(a) * d).toFixed(2)}`;
}).join(' ');

/** The torn top edge a section laps over the last one with. */
export const Tear: React.FC<{ className?: string }> = ({ className = '' }) => <span className={`h-tear ${className}`} aria-hidden="true"><i /><i /></span>;
