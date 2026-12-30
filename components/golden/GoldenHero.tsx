import React, { useEffect, useRef } from 'react';
import { usePerformance } from '../../contexts/PerformanceContext';
import { NAV, goTo } from '../../lib/sections';
import { GitHubIcon, LinkedInIcon, MailIcon } from '../Icons';
import SceneCanvas from './SceneCanvas';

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

  // Each afterimage is the cutout filled in with its colour, once; as CSS masks they'd be worked out every frame.
  const tint = (img: HTMLImageElement) => layers.current.slice(1).forEach((el, i) => {
    if (!(el instanceof HTMLCanvasElement)) return;
    el.width = el.height = Math.min(img.naturalWidth, 720);
    const ctx = el.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, el.width, el.height);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = GHOSTS[i];
    ctx.fillRect(0, 0, el.width, el.height);
  });

  return (
    <div className="g-portrait-cut">
      {GHOSTS.map((colour, i) => (
        <canvas key={colour} ref={el => { layers.current[i + 1] = el; }} className="g-ghost" style={{ zIndex: GHOSTS.length - i }} />
      ))}
      <img ref={el => { layers.current[0] = el; }} className="g-person" src={PERSON} alt="Evan Chen" draggable={false} fetchPriority="high" onLoad={e => tint(e.currentTarget)} />
    </div>
  );
};

/** Where light catches the letters, as shares of the logo, and how big and when. */
const GLINTS = [{ x: 23, y: 42, r: 11, d: 0 }, { x: 86, y: 17, r: 14, d: 0.9 }, { x: 42, y: 69, r: 9, d: 1.7 }, { x: 83, y: 59, r: 11, d: 2.4 }];

/** The logo's picture (made by scripts/golden-logo.mjs): its sheet, and how far its rims reach past that. */
export const LOGO = { src: `${import.meta.env.BASE_URL}images/golden-logo.webp`, w: 860, h: 560, bleed: 44 };

const Logo: React.FC = () => (
  <div className="g-logo" aria-hidden="true">
  <img src={LOGO.src} alt="" draggable={false} style={{ left: `${(-LOGO.bleed / LOGO.w) * 100}%`, top: `${(-LOGO.bleed / LOGO.h) * 100}%`, width: `${(1 + (2 * LOGO.bleed) / LOGO.w) * 100}%` }} />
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
