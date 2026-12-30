import React from 'react';
import { DAYS, timeOfDay, useNow } from '../../lib/calendar';
import { daysToFull, litPath, phaseShare } from '../../lib/moon/phase';
import { NAV, goTo, useMenu, useSection } from '../../lib/sections';
import { Word } from './Lettering';

interface Props {
  dark: boolean;
  onDark: () => void;
}

/** Today, with tonight's real moon and how long it has till it's full. Pressing the moon brings on the dark hour. */
const Clock: React.FC<Props> = ({ dark, onDark }) => {
  const now = useNow();
  const left = daysToFull(now);
  return (
    <div className="m-clock">
      <p className="m-date"><b>{now.getMonth() + 1}/{now.getDate()}</b><span>{DAYS[now.getDay()]}</span></p>
      <p className="m-time">{dark ? 'Dark hour' : timeOfDay(now)}</p>
      <button type="button" className="m-phase" onClick={onDark} aria-pressed={dark} aria-label="Dark hour" title={dark ? 'End the dark hour' : 'Bring on the dark hour'}>
        <svg viewBox="-24 -24 48 48" aria-hidden="true">
          <circle r="22" className="m-phase-dark" />
          <path d={dark ? 'M0 -22 A22 22 0 1 1 0 22 A22 22 0 1 1 0 -22 Z' : litPath(phaseShare(now), 22)} className="m-phase-lit" />
        </svg>
      </button>
      <p className="m-full">{left ? <>Full in <b>{left}</b></> : <b>Full</b>}</p>
    </div>
  );
};

const MoonHeader: React.FC<Props> = clock => {
  const section = useSection();
  const { open, setOpen, leave } = useMenu();
  return (
    <>
      <header className={`ui-content m-header ${section === 'home' ? 'is-home' : ''}`}>
        <nav className="m-nav" aria-label="Main">
          <a href="#home" className="m-mark" onClick={e => goTo(e, 'home')} aria-label="Evan Chen, back to the top">EC</a>
          {NAV.filter(n => n.id !== 'home').map(({ id, name }) => (
            <a key={id} href={`#${id}`} onClick={e => goTo(e, id)} aria-current={section === id ? 'true' : undefined}><span>{name}</span></a>
          ))}
        </nav>
        <Clock {...clock} />
        <button type="button" className={`m-burger ${open ? 'is-open' : ''}`} onClick={() => setOpen(o => !o)} aria-label="Menu" aria-expanded={open}><i /><i /><i /></button>
      </header>
      <div className={`m-sheet ${open ? 'is-open' : ''}`} aria-hidden={!open} onClick={() => setOpen(false)}>
        <nav className="m-menu" aria-label="Menu">
          {NAV.map(({ id, name }, i) => (
            <Word key={id} text={name} i={i} on={section === id} href={`#${id}`} tabIndex={open ? 0 : -1} onClick={e => leave(e, id)} />
          ))}
        </nav>
      </div>
    </>
  );
};

export default React.memo(MoonHeader);
