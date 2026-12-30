import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { keepDrawn } from '../../lib/keepDrawn';
import { letter } from '../../lib/heist/lettering';
import { BLEED, Tone, cutUp, measureRansom, wordWidth } from '../../lib/heist/letters';

interface Props {
  text: string;
  tone?: Tone;
  /** Cut out once more round the outside, for black ground. */
  rim?: boolean;
  /** Which way it's cut up, of the many it could be. */
  seed?: number;
  /** Cut straighter and with fewer scraps, for a small title or a long one. */
  tidy?: boolean;
  className?: string;
}

/**
 * Lettering for a ransom note. The page leaves a space as wide as each word, so
 * it wraps and scales like any text; a canvas over them shows the drawing
 * (lib/heist/letters.ts), and the words themselves are there for whoever's listening.
 */
const Ransom: React.FC<Props> = ({ text, tone = 'light', rim = false, seed = 1, tidy = false, className = '' }) => {
  const box = useRef<HTMLSpanElement>(null), art = useRef<HTMLCanvasElement>(null);
  const words = useMemo(() => cutUp(text, seed, tidy), [text, seed, tidy]);
  useLayoutEffect(() => {
    const el = box.current, canvas = art.current;
    if (el && canvas) return keepDrawn(el, () => letter(canvas, measureRansom(el, words, tone, rim)));
  }, [words, tone, rim]);
  return (
    <span ref={box} className={`h-ransom ${className}`}>
      <span className="sr-only">{text}</span>
      <span className="h-cut" aria-hidden="true">
        {words.map((word, w) => (
          <React.Fragment key={w}>
            {w > 0 && ' '}
            <span data-word style={{ width: `${wordWidth(word).toFixed(3)}em` }} />
          </React.Fragment>
        ))}
      </span>
      <canvas ref={art} style={{ inset: `${-BLEED}em` }} aria-hidden="true" />
    </span>
  );
};

export default React.memo(Ransom);
