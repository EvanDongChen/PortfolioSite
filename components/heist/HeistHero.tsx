import React, { useState } from 'react';
import { NAV, goTo } from '../../lib/sections';
import { GitHubIcon, LinkedInIcon, MailIcon } from '../Icons';
import { Word } from './HeistHeader';
import Ransom from './Ransom';

export const PERSON = `${import.meta.env.BASE_URL}images/portraits/person-heist.webp`;
const MENU = NAV.filter(n => n.id !== 'home');

/** The opening: the name, the menu, Evan and what he has to say. It comes on once `live`. */
const HeistHero: React.FC<{ live: boolean }> = ({ live }) => {
  const [at, setAt] = useState(0);
  return (
    <div className={`ui-content h-hero ${live ? '' : 'is-waiting'}`}>
      <h1 className="h-name"><Ransom text="Evan Chen" seed={1} /></h1>
      <p className="h-role"><span>Computer Science Student &amp; Developer</span></p>
      <div className="h-poster">
        <i className="h-ink" aria-hidden="true" />
        <img src={PERSON} alt="Evan Chen" draggable={false} fetchPriority="high" />
      </div>

      <nav className="h-menu h-hero-menu" aria-label="Sections">
        {MENU.map(({ id, name }, i) => (
          <Word key={id} text={name} i={i} on={at === i} href={`#${id}`} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={e => goTo(e, id)} />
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
