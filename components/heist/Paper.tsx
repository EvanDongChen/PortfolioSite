import React from 'react';

/** The flat things the heist's sets are made of. */

/** A five-pointed star round the origin, `r` to its points. */
export const starPoints = (r: number, waist = 0.48) => Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * waist : r;
  return `${(Math.cos(a) * d).toFixed(2)},${(Math.sin(a) * d).toFixed(2)}`;
}).join(' ');

/** Ink thrown at the wall: long spikes, short ones and a few drops that got away. */
const SPIKES = [[96, 0], [38, 9], [70, 17], [40, 27], [100, 40], [42, 52], [62, 60], [36, 71], [88, 86], [40, 98], [74, 108], [38, 119], [100, 133], [44, 146], [60, 157], [37, 168], [92, 181], [40, 193], [66, 204], [36, 214], [84, 229], [42, 241], [98, 254], [40, 266], [64, 277], [37, 287], [90, 301], [41, 314], [72, 325], [39, 336], [58, 346], [36, 354]];
const SPLAT = SPIKES.map(([r, a]) => `${(Math.cos((a * Math.PI) / 180) * r).toFixed(1)},${(Math.sin((a * Math.PI) / 180) * r).toFixed(1)}`).join(' ');
export const Splat: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg className={`h-splat ${className}`} viewBox="-120 -110 240 220" aria-hidden="true">
    <polygon points={SPLAT} />
    {[[104, 22, 5], [-96, 52, 7], [-108, -30, 4], [60, -98, 5], [82, 82, 4], [-60, 94, 5]].map(([x, y, r]) => <polygon key={x} points={starPoints(r * 1.6)} transform={`translate(${x} ${y}) rotate(${x})`} />)}
  </svg>
);

/** The torn top edge a section laps over the last one with. */
export const Tear: React.FC<{ className?: string }> = ({ className = '' }) => <span className={`h-tear ${className}`} aria-hidden="true"><i /><i /><i /></span>;
