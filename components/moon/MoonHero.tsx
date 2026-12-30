import React, { useRef, useState } from 'react';
import { NAV, goTo } from '../../lib/sections';
import { GitHubIcon, LinkedInIcon, MailIcon } from '../Icons';
import { Word } from './Lettering';
import { useLean } from './useLean';

const portrait = (world: string) => `${import.meta.env.BASE_URL}images/portraits/person-${world}.webp`;
export const PERSON = portrait('moon');
const MENU = NAV.filter(n => n.id !== 'home');

interface Props {
  live: boolean;
  /** What the sea draws its moon behind. */
  moon: React.RefObject<HTMLDivElement | null>;
  dark: boolean;
}

/** The opening: Evan under a full moon, the name either side, and the menu. It comes on once `live`. */
const MoonHero: React.FC<Props> = ({ live, moon, dark }) => {
  const [at, setAt] = useState(0);
  const hero = useRef<HTMLDivElement>(null);
  // Fetched the first time it's wanted, and kept, to fade between.
  const [everDark, setEverDark] = useState(dark);
  if (dark && !everDark) setEverDark(true);
  useLean(hero);
  return (
    <div ref={hero} className={`ui-content m-hero ${live ? '' : 'is-waiting'}`}>
      <h1 className="m-name"><span>Evan</span> <span>Chen</span></h1>
      <div ref={moon} className="m-moon" aria-hidden="true" />
      <img className="m-person" src={PERSON} alt="Evan Chen" draggable={false} fetchPriority="high" />
      {everDark && <img className="m-person m-person-dark" src={portrait('darkhour')} alt="" draggable={false} />}
      <p className="m-role"><span>Computer Science Student &amp; Developer</span></p>

      <div className="m-talk">
        <p className="m-talk-name" aria-hidden="true">Evan</p>
        <p className="m-talk-text">
          A passionate CS student with experience in full-stack development, object-oriented programming, and game development. Check out my projects to see how I'm growing as a developer! I also love drawing, check out{' '}
          <a href="https://www.instagram.com/hangyodonevantures/" target="_blank" rel="noopener noreferrer">my art</a>.
        </p>
        <div className="m-links">
          <a href="https://github.com/evandongchen" target="_blank" rel="noopener noreferrer"><GitHubIcon className="w-5 h-5" /><span>GitHub</span></a>
          <a href="https://www.linkedin.com/in/evandongchen/" target="_blank" rel="noopener noreferrer"><LinkedInIcon className="w-5 h-5" /><span>LinkedIn</span></a>
          <a href="mailto:evanchen0609@gmail.com"><MailIcon className="w-5 h-5" /><span>Email</span></a>
        </div>
      </div>

      <nav className="m-menu m-hero-menu" aria-label="Sections">
        {MENU.map(({ id, name }, i) => (
          <Word key={id} text={name} i={i} on={at === i} href={`#${id}`} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={e => goTo(e, id)} />
        ))}
      </nav>
    </div>
  );
};

export default React.memo(MoonHero);
