/** The real moon: how old it is, and how long till it's full. */

const SYNODIC = 29.530588853;
/** A new moon to count from: 6 January 2000, 18:14 UTC. */
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);

/** Days since the last new moon. */
export const moonAge = (now: Date) => ((((now.getTime() - NEW_MOON) / 86400000) % SYNODIC) + SYNODIC) % SYNODIC;

/** Whole days until it's next full; 0 on the night itself. */
export const daysToFull = (now: Date) => {
  const left = (SYNODIC / 2 - moonAge(now) + SYNODIC) % SYNODIC;
  return left > SYNODIC - 0.7 ? 0 : Math.round(left);
};

/** The lit part of a moon of radius `r` round the origin, as an SVG path; `share` is how far through its month it is (0.5 is full). */
export const litPath = (share: number, r: number) => {
  const s = ((share % 1) + 1) % 1, waxing = s < 0.5;
  // The terminator is half an ellipse, bulging into the dark half past the quarters.
  const bulge = Math.cos(s * Math.PI * 2) * r;
  const lit = waxing ? 1 : 0;
  return `M0 ${-r} A${r} ${r} 0 0 ${lit} 0 ${r} A${Math.abs(bulge).toFixed(2)} ${r} 0 0 ${bulge > 0 === waxing ? 0 : 1} 0 ${-r} Z`;
};
export const phaseShare = (now: Date) => moonAge(now) / SYNODIC;

const NUMERALS: [number, string][] = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
/** Roman numerals, as on the tarot. */
export const roman = (n: number) => {
  let left = n, out = '';
  for (const [value, mark] of NUMERALS) while (left >= value) { out += mark; left -= value; }
  return out;
};
