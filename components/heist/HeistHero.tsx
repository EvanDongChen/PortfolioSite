import React, { useRef, useState } from 'react';
import { usePerformance } from '../../contexts/PerformanceContext';
import { NAV } from '../../lib/sections';
import { GitHubIcon, LinkedInIcon, MailIcon } from '../Icons';
import { cutTo } from './CutIn';
import { Word } from './HeistHeader';
import { starPoints } from './Paper';
import Ransom from './Ransom';

const portrait = (world: string) => `${import.meta.env.BASE_URL}images/portraits/person-${world}.webp`;
export const PERSON = portrait('heist');
const MENU = NAV.filter(n => n.id !== 'home');

/** Evan in three inks. Where the cursor is, a star's torn out of the print, with the photo under it. */
const Poster: React.FC = () => {
  const { reducedMotion } = usePerformance();
  const box = useRef<HTMLDivElement>(null);
  const [torn, setTorn] = useState(false);
  const move = (e: React.PointerEvent) => {
    const el = box.current;
    if (!el || (reducedMotion && e.pointerType !== 'touch')) return;
    const at = el.getBoundingClientRect();
    el.style.setProperty('--x', `${(((e.clientX - at.left) / at.width) * 100).toFixed(2)}%`);
    el.style.setProperty('--y', `${(((e.clientY - at.top) / at.height) * 100).toFixed(2)}%`);
    if (!torn) setTorn(true);
  };
  return (
    <div ref={box} className={`h-poster ${torn ? 'is-torn' : ''}`} onPointerMove={move} onPointerLeave={() => setTorn(false)}>
      <i className="h-ink" aria-hidden="true" />
      <img src={PERSON} alt="Evan Chen" draggable={false} fetchPriority="high" />
      <span className="h-tornout" aria-hidden="true">
        <svg viewBox="-100 -100 200 200"><polygon points={starPoints(98)} /></svg>
      </span>
      {torn && <img className="h-photo" src={portrait('golden')} alt="" draggable={false} />}
    </div>
  );
};

/** The opening: the name, the menu, Evan's poster and what he has to say. It comes on once `live`. */
const HeistHero: React.FC<{ live: boolean }> = ({ live }) => {
  const [at, setAt] = useState(0);
  return (
    <div className={`ui-content h-hero ${live ? '' : 'is-waiting'}`}>
      <h1 className="h-name"><Ransom text="Evan Chen" seed={1} /></h1>
      <p className="h-role"><span>Computer Science Student &amp; Developer</span></p>
      <Poster />

      <nav className="h-menu h-hero-menu" aria-label="Sections">
        {MENU.map(({ id, name }, i) => (
          <Word key={id} text={name} i={i} on={at === i} href={`#${id}`} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={e => cutTo(e, id)} />
        ))}
      </nav>

      <div className="h-talk">
        <p className="h-talk-name" aria-hidden="true"><Ransom text="Evan" seed={6} /></p>
        <p className="h-box h-talk-text">
          A passionate CS student with experience in full-stack development, object-oriented programming, and game development. Check out my projects to see how I'm growing as a developer! I also love drawing, check out{' '}
          <a href="https://www.instagram.com/hangyodonevantures/" target="_blank" rel="noopener noreferrer">my art</a>.
        </p>
        <div className="h-links">
          <a href="https://github.com/evandongchen" target="_blank" rel="noopener noreferrer"><GitHubIcon className="w-5 h-5" /><span>GitHub</span></a>
          <a href="https://www.linkedin.com/in/evandongchen/" target="_blank" rel="noopener noreferrer"><LinkedInIcon className="w-5 h-5" /><span>LinkedIn</span></a>
          <a href="mailto:evanchen0609@gmail.com"><MailIcon className="w-5 h-5" /><span>Email</span></a>
        </div>
      </div>
    </div>
  );
};

export default React.memo(HeistHero);
