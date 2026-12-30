import React from 'react';
import { DAYS, timeOfDay, useNow } from '../../lib/calendar';
import { NAV, useMenu, useSection } from '../../lib/sections';
import { cutTo } from './CutIn';
import Ransom from './Ransom';

interface Props {
  eye: boolean;
  onEye: () => void;
}

/** Today, pasted up in the corner, and the eye that picks out whatever can be pressed. */
const Today: React.FC<Props> = ({ eye, onEye }) => {
  const now = useNow();
  return (
    <div className="h-today">
      <p className="h-date"><Ransom text={`${now.getMonth() + 1}/${now.getDate()}`} seed={3} /></p>
      <p className="h-day">{DAYS[now.getDay()]}</p>
      <p className="h-time">{timeOfDay(now)}</p>
      <button type="button" className="h-eye" onClick={onEye} aria-pressed={eye} aria-label="Third eye" title={eye ? 'Close the third eye' : 'Open the third eye'}>
        <svg viewBox="-32 -22 64 44" aria-hidden="true">
          <path d="M-30 2 L-12 -15 L10 -17 L30 -4 L14 13 L-10 15 Z" />
          <polygon points="0,-12 3.4,-3.6 12,-3.4 5.2,2 7.6,10.4 0,5.6 -7.6,10.4 -5.2,2 -12,-3.4 -3.4,-3.6" />
        </svg>
      </button>
    </div>
  );
};

const HeistHeader: React.FC<Props> = today => {
  const section = useSection();
  const { open, setOpen, leave } = useMenu();
  return (
    <>
      <header className={`ui-content h-header ${section === 'home' ? 'is-home' : ''}`}>
        <nav className="h-nav" aria-label="Main">
          {NAV.map(({ id, name }) => (
            <a key={id} href={`#${id}`} onClick={e => cutTo(e, id)} aria-current={section === id ? 'true' : undefined} tabIndex={section === 'home' ? -1 : undefined}><span>{name}</span></a>
          ))}
        </nav>
        <Today {...today} />
        <button type="button" className={`h-burger ${open ? 'is-open' : ''}`} onClick={() => setOpen(o => !o)} aria-label="Menu" aria-expanded={open}><i /><i /><i /></button>
      </header>
      <div className={`h-sheet ${open ? 'is-open' : ''}`} aria-hidden={!open} onClick={() => setOpen(false)}>
        <nav className="h-menu" aria-label="Menu">
          {NAV.map(({ id, name }, i) => <Word key={id} text={name} i={i} on={section === id} href={`#${id}`} tabIndex={open ? 0 : -1} onClick={e => leave(e, id)} />)}
        </nav>
      </div>
    </>
  );
};

interface WordProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  text: string;
  /** Its place in the stack, which sets its angle. */
  i: number;
  on: boolean;
}

/** A word of a menu. The one that's `on` stands up, on shards of black, white and cyan. */
export const Word: React.FC<WordProps> = ({ text, i, on, ...link }) => (
  <a {...link} className={`h-word ${on ? 'is-on' : ''}`} style={{ '--i': i } as React.CSSProperties}>
    <i className="h-shard" aria-hidden="true" /><i className="h-shard" aria-hidden="true" /><i className="h-shard" aria-hidden="true" />
    <Ransom text={text} seed={i + 2} />
  </a>
);

export default React.memo(HeistHeader);
