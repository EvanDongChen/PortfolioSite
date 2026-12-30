import React, { useEffect, useRef, useState } from 'react';
import { usePerformance } from '../../contexts/PerformanceContext';
import { Project } from '../../types';

interface Props {
  /** What's on; nothing, and it shows the test card. */
  project: Project | null;
  /** The channel's number, from 1. */
  channel: number;
  /** Which way the dial last turned. */
  turn: number;
  onPrev: () => void;
  onNext: () => void;
}

// The silhouette's pieces, on a 1000 x 755 sheet.
// The aerials have drawings (and so layers) of their own, over a part of the sheet, so whipping them about repaints nothing.
const AERIAL_BOX = { x: 280, y: 0, w: 480, h: 160 };
const AERIALS: [path: string, hinge: [x: number, y: number]][] = [
  ['M462 126 L300 26 L388 6 L478 118 Z M330 28 L446 104 L384 21 Z', [470, 122]],
  ['M522 118 L640 2 L742 20 L538 126 Z M646 18 L560 102 L708 26 Z', [530, 122]],
];
const HOOD = 'M408 152 C412 104 588 104 592 152 Z';
const FEET = 'M196 632 L276 632 L228 751 L166 751 Z M724 632 L804 632 L836 751 L774 751 Z';
const CABINET = 'M44 146 C300 132 700 132 956 146 C980 148 990 158 991 182 C1000 326 1000 463 989 607 C987 631 978 641 954 642 C700 653 300 653 46 642 C22 641 13 631 11 607 C0 463 0 326 9 182 C10 158 20 148 44 146 Z';
const SCREEN = 'M92 192 C78 194 70 202 69 218 C62 338 62 450 69 570 C70 586 78 594 92 596 C300 606 552 606 742 596 C756 594 764 586 765 570 C772 450 772 338 765 218 C764 202 756 194 742 192 C552 182 300 182 92 192 Z';

const NOISE_W = 128, NOISE_H = 76;
/** How long the snow lasts on a change of channel, and how it lets the picture through. */
const SNOW_MS = 460;

/** Fills a small canvas with snow, and a brighter bar rolling through it. */
const snow = (ctx: CanvasRenderingContext2D, image: ImageData, t: number) => {
  const d = new Uint32Array(image.data.buffer);
  const roll = (t * 0.09) % (NOISE_H + 24) - 12;
  for (let y = 0, i = 0; y < NOISE_H; y++) {
    const lift = Math.abs(y - roll) < 9 ? 70 : 0;
    for (let x = 0; x < NOISE_W; x++, i++) {
      const v = Math.min(255, ((Math.random() * 210) | 0) + lift);
      d[i] = 0xff000000 | (v << 16) | (v << 8) | v;
    }
  }
  ctx.putImageData(image, 0, 0);
};

/**
 * The set itself: a black silhouette of an old television that won't stand
 * still. It hops when the channel changes, its aerials whip about, the dial
 * clicks round and the picture comes up through snow; left alone, it sways,
 * and now and then gives a little jump of its own.
 */
const Television: React.FC<Props> = ({ project, channel, turn, onPrev, onNext }) => {
  const { reducedMotion } = usePerformance();
  const bodyRef = useRef<HTMLDivElement>(null);
  const noiseRef = useRef<HTMLCanvasElement>(null);
  const aerials = useRef<(SVGSVGElement | null)[]>([]);
  const first = useRef(true);
  // The picture that's showing: the last one stays up until snow covers it.
  const [picture, setPicture] = useState(project);
  // A squarish picture is shown whole, over a blur of itself, rather than cropped to fit.
  const [narrow, setNarrow] = useState(false);
  const title = project?.title;

  useEffect(() => {
    const body = bodyRef.current, canvas = noiseRef.current, ctx = canvas?.getContext('2d');
    if (reducedMotion || !body || !canvas || !ctx) { setPicture(project); first.current = false; return; }
    const opening = first.current;
    first.current = false;
    if (!opening) {
      const lean = (turn || 1) * 3.2;
      body.animate([
        { transform: 'none', easing: 'cubic-bezier(.3,0,.6,1)' },
        { transform: 'scale(1.07,.88)', offset: 0.14, easing: 'cubic-bezier(.1,.7,.3,1)' },
        { transform: `translateY(-7%) rotate(${lean}deg) scale(.95,1.07)`, offset: 0.4, easing: 'cubic-bezier(.6,0,.9,.4)' },
        { transform: 'scale(1.06,.92)', offset: 0.64, easing: 'ease-out' },
        { transform: `rotate(${-lean * 0.35}deg) scale(.985,1.02)`, offset: 0.82 },
        { transform: 'none' },
      ], { duration: 620 });
      aerials.current.forEach((el, i) => el?.animate(
        [0, -26, 20, -13, 8, -3, 0].map(a => ({ transform: `rotate(${a * (i ? -1 : 1) * (turn || 1)}deg)` })),
        { duration: 900, easing: 'ease-out' },
      ));
    }
    const image = ctx.createImageData(NOISE_W, NOISE_H);
    const t0 = performance.now();
    let raf = 0, last = 0, swapped = false;
    const frame = (now: number) => {
      const age = now - t0;
      if (now - last > 34) {
        last = now;
        snow(ctx, image, now);
        canvas.style.opacity = String(age < SNOW_MS * 0.55 ? 1 : Math.max(0, 1 - (age - SNOW_MS * 0.55) / (SNOW_MS * 0.45)));
      }
      if (!swapped && age > 60) { swapped = true; setPicture(project); }
      if (age < SNOW_MS) raf = requestAnimationFrame(frame);
      else canvas.style.opacity = '0';
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); setPicture(project); };
    // Only a new channel is a change of picture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, reducedMotion]);

  return (
    <div className="g-tv">
      <div className="g-tv-shadow" aria-hidden="true" />
      <div className="g-tv-idle">
        <div ref={bodyRef} className="g-tv-body">
          <div className="g-tv-screen">
            {picture ? (
              <>
                {narrow && <div className="g-tv-blur" style={{ backgroundImage: `url("${picture.image}")` }} />}
                <img
                  key={picture.title}
                  className={narrow ? 'is-narrow' : ''}
                  src={picture.image}
                  alt={`Screenshot of ${picture.title}`}
                  decoding="async"
                  draggable={false}
                  onLoad={e => setNarrow(e.currentTarget.naturalWidth < e.currentTarget.naturalHeight * 1.4)}
                />
              </>
            ) : (
              <div className="g-tv-bars"><span>No signal</span></div>
            )}
            <canvas ref={noiseRef} width={NOISE_W} height={NOISE_H} aria-hidden="true" />
            <div className="g-tv-glass" aria-hidden="true" />
            <span key={channel} className="g-tv-osd" aria-hidden="true">{project ? `CH ${String(channel).padStart(2, '0')}` : 'CH --'}</span>
          </div>
          {/* A pale rim round the whole silhouette first, so it stands out from the dark looks too. */}
          <svg className="g-tv-shell" viewBox="0 0 1000 755" aria-hidden="true">
            <g className="g-tv-rim"><path d={FEET} /><path d={HOOD} /><path d={CABINET} /></g>
          </svg>
          {AERIALS.map(([d, [x, y]], i) => (
            <svg
              key={x}
              ref={el => { aerials.current[i] = el; }}
              className="g-tv-aerial"
              viewBox={`${AERIAL_BOX.x} ${AERIAL_BOX.y} ${AERIAL_BOX.w} ${AERIAL_BOX.h}`}
              style={{ transformOrigin: `${((x - AERIAL_BOX.x) / AERIAL_BOX.w) * 100}% ${((y - AERIAL_BOX.y) / AERIAL_BOX.h) * 100}%` }}
              aria-hidden="true"
            >
              <path className="g-tv-rim" d={d} />
              <path d={d} fillRule="evenodd" />
            </svg>
          ))}
          <svg className="g-tv-shell" viewBox="0 0 1000 755" aria-hidden="true">
            <path d={HOOD} />
            <path d={FEET} />
            <path fillRule="evenodd" d={`${CABINET} ${SCREEN}`} />
            {/* The speaker. */}
            <g fill="#fff">
              {[0, 1, 2, 3, 4, 5, 6].map(i => <rect key={i} x={818} y={204 + i * 21} width={134} height={11.5} rx={2} transform={`rotate(1 885 ${204 + i * 21})`} />)}
            </g>
          </svg>
          <div className="g-tv-controls">
            <button type="button" className="g-tv-knob" onClick={onPrev} aria-label="Previous project" title="Previous channel"><i /></button>
            <button type="button" className="g-tv-knob" onClick={onNext} aria-label="Next project" title="Next channel"><i /></button>
            <button type="button" className="g-tv-dial" onClick={onNext} aria-hidden="true" tabIndex={-1} title="Turn the dial">
              <svg viewBox="-50 -50 100 100" style={{ transform: `rotate(${channel * 30}deg)` }}>
                {Array.from({ length: 20 }, (_, i) => <rect key={i} x={-4.4} y={-49} width={8.8} height={12} fill="#fff" transform={`rotate(${i * 18})`} />)}
                <circle r={41} fill="#fff" />
                <circle r={24} fill="none" stroke="#0d0b0a" strokeWidth={9} />
                <rect x={-4} y={-40} width={8} height={17} fill="#0d0b0a" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default React.memo(Television);
