import React, { useEffect, useRef } from 'react';
import { usePerformance } from '../../contexts/PerformanceContext';
import { GitHubIcon, LinkedInIcon, MailIcon } from '../Icons';
import SceneCanvas from './SceneCanvas';
import { NAV, goTo } from './nav';

const PERSON = `${import.meta.env.BASE_URL}images/portraits/person-golden.webp`;
/** The afterimages behind the portrait, nearest first. */
const GHOSTS = ['#ffd21c', '#ff7a1a', '#ff3fb4', '#7a3cf0', '#1b6bff', '#12c8a0'];

/**
 * Evan's cutout standing in the rings, with a rainbow of afterimages strung out
 * behind. Each one chases the one in front, so they bunch and spread as the
 * portrait leans towards the cursor.
 */
const Portrait: React.FC<{ live: boolean }> = ({ live }) => {
  const { reducedMotion } = usePerformance();
  const layers = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    // Layer 0 is the portrait; the rest trail off to one side.
    const spread = (layers.current[0]?.offsetWidth ?? 540) * 0.031;
    const place = (el: HTMLElement | null, i: number, x: number, y: number) => { if (el) el.style.transform = `translate3d(${x + i * spread}px, ${y}px, 0)`; };
    if (reducedMotion) { layers.current.forEach((el, i) => place(el, i, 0, 0)); return; }
    // Off to one side until it's time to come on.
    if (!live) { layers.current.forEach((el, i) => place(el, i, 900, 0)); return; }
    const at = layers.current.map((_, i) => ({ x: 420 + i * 60, y: 0 }));
    const aim = { x: 0, y: 0 };
    let raf = 0;
    const frame = () => {
      let moving = false;
      at.forEach((p, i) => {
        const to = i ? at[i - 1] : aim;
        const k = i ? 0.3 : 0.13;
        const dx = to.x - p.x, dy = to.y - p.y;
        p.x += dx * k;
        p.y += dy * k;
        if (Math.abs(dx) + Math.abs(dy) > 0.08) moving = true;
        place(layers.current[i], i, p.x, p.y);
      });
      raf = moving ? requestAnimationFrame(frame) : 0;
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || window.scrollY > window.innerHeight) return;
      aim.x = ((e.clientX / window.innerWidth) * 2 - 1) * 16;
      aim.y = ((e.clientY / window.innerHeight) * 2 - 1) * 7;
      wake();
    };
    wake();
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', onMove); };
  }, [reducedMotion, live]);

  return (
    <div className="g-portrait-cut">
      {GHOSTS.map((colour, i) => (
        <div
          key={colour}
          ref={el => { layers.current[i + 1] = el; }}
          className="g-ghost"
          style={{ background: colour, zIndex: GHOSTS.length - i, WebkitMaskImage: `url(${PERSON})`, maskImage: `url(${PERSON})` }}
        />
      ))}
      <img ref={el => { layers.current[0] = el; }} className="g-person" src={PERSON} alt="Evan Chen" draggable={false} fetchPriority="high" />
    </div>
  );
};

/** Steps down the side of the logo's letters. */
const DEPTH = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/** Where light catches the letters, as shares of the logo, and how big and when. */
const GLINTS = [{ x: 23, y: 42, r: 11, d: 0 }, { x: 86, y: 17, r: 14, d: 0.9 }, { x: 42, y: 69, r: 9, d: 1.7 }, { x: 83, y: 59, r: 11, d: 2.4 }];

/** The logo: one drawing in layers, so every line's rims run together. */
const Logo: React.FC = () => (
  <div className="g-logo" aria-hidden="true">
  <svg viewBox="0 0 860 560">
    <defs>
      <g id="g-logo-words">
        <g transform="rotate(-9 430 280)">
          <text x="58" y="246" className="g-logo-big">Evan</text>
          <text x="196" y="424" className="g-logo-big">Chen</text>
          <text x="150" y="494" className="g-logo-small">Computer Science Student</text>
          <text x="262" y="548" className="g-logo-small" style={{ fontSize: 58 }}>&amp; DEVELOPER</text>
        </g>
      </g>
    </defs>
    {/* Rims first, each following the letters' depth all the way down. */}
    {([['#0d0b0a', 56], ['#ffb800', 44], ['#0d0b0a', 19]] as const).map(([colour, width]) => DEPTH.map(i => (
      <use key={`${width}-${i}`} href="#g-logo-words" x={-i * 1.1} y={i * 1.7} fill={colour} stroke={colour} strokeWidth={width} />
    )))}
    <use href="#g-logo-words" fill="#fff" />
  </svg>
  {/* Drawings of their own, so twinkling never repaints the letters. */}
  {GLINTS.map(({ x, y, r, d }) => (
    <svg key={x} className="g-logo-glint" viewBox="-10 -12 20 24" style={{ left: `${x}%`, top: `${y}%`, width: `${r}%`, animationDelay: `${d}s` }}>
      <path d="M0 -11 Q.9 -.9 8.8 0 Q.9 .9 0 11 Q-.9 .9 -8.8 0 Q-.9 -.9 0 -11 Z" />
    </svg>
  ))}
  </div>
);

/** The opening scene, laid out like a game's title screen: logo, cast, menu. It comes on once `live`. */
const GoldenHero: React.FC<{ live: boolean }> = ({ live }) => {
  const portrait = useRef<HTMLDivElement>(null);
  return (
    <>
      <SceneCanvas look="title" anchor={portrait} anchorShare={0.5} hold={!live} />
      <div className={`ui-content g-wrap g-hero ${live ? '' : 'is-waiting'}`}>
        <div className="g-hero-logo">
          <h1 className="sr-only">Evan Chen</h1>
          <p className="sr-only">Computer Science Student &amp; Developer</p>
          <Logo />
        </div>

        <div ref={portrait} className="g-portrait">
          <div className="g-portrait-disc" aria-hidden="true" />
          <Portrait live={live} />
        </div>

        <div className="g-hero-talk">
          <div className="g-panel g-talk">
            <p className="g-talk-name" aria-hidden="true">Evan</p>
            <p>
              A passionate CS student with experience in full-stack development, object-oriented programming, and game development. Check out my projects to see how I'm growing as a developer! I also love drawing, check out{' '}
              <a href="https://www.instagram.com/hangyodonevantures/" target="_blank" rel="noopener noreferrer">my art</a>.
            </p>
          </div>
          <div className="g-links">
            <a href="https://github.com/evandongchen" target="_blank" rel="noopener noreferrer"><GitHubIcon className="w-5 h-5" /><span>GitHub</span></a>
            <a href="https://www.linkedin.com/in/evandongchen/" target="_blank" rel="noopener noreferrer"><LinkedInIcon className="w-5 h-5" /><span>LinkedIn</span></a>
            <a href="mailto:evanchen0609@gmail.com"><MailIcon className="w-5 h-5" /><span>Email</span></a>
          </div>
        </div>

        <nav className="g-menu" aria-label="Sections">
          {NAV.filter(n => n.id !== 'home').map(({ id, name }, i) => (
            <a key={id} href={`#${id}`} onClick={e => goTo(e, id)} style={{ '--i': i } as React.CSSProperties}><span>{name}</span></a>
          ))}
        </nav>
      </div>
    </>
  );
};

export default React.memo(GoldenHero);
