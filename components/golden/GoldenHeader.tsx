import React from 'react';
import { DAYS, timeOfDay, useNow } from '../../lib/calendar';
import { NAV, goTo, useMenu, useSection } from '../../lib/sections';
import { Ink } from './Lettering';

/** Today, on the corner of the screen where such games keep it. */
const Calendar: React.FC = () => {
  const now = useNow();
  const day = now.getDay();
  return (
    <div className="g-calendar" aria-hidden="true">
      <div className="g-calendar-date">
        <b>{now.getMonth() + 1}</b><i /><b>{now.getDate()}</b>
        <span className={day === 0 ? 'is-sun' : day === 6 ? 'is-sat' : ''}>{DAYS[day]}</span>
      </div>
      <p>{timeOfDay(now)}</p>
    </div>
  );
};

const GoldenHeader: React.FC = () => {
  const section = useSection();
  const { open, setOpen, leave } = useMenu();

  return (
    <>
      <header className={`ui-content g-header ${section === 'home' ? 'is-home' : ''}`}>
        <nav className="g-nav" aria-label="Main">
          <a href="#home" className="g-header-logo" onClick={e => goTo(e, 'home')} aria-label="Evan Chen, back to the top"><Ink text="EC" face="title" /></a>
          {NAV.filter(n => n.id !== 'home').map(({ id, name }) => (
            <a key={id} href={`#${id}`} onClick={e => goTo(e, id)} aria-current={section === id ? 'true' : undefined}><span>{name}</span></a>
          ))}
        </nav>
        <Calendar />
        <button type="button" className={`g-burger ${open ? 'is-open' : ''}`} onClick={() => setOpen(o => !o)} aria-label="Menu" aria-expanded={open}><i /><i /><i /></button>
      </header>
      <div className={`g-sheet ${open ? 'is-open' : ''}`} aria-hidden={!open} onClick={() => setOpen(false)}>
        <nav className="g-menu" aria-label="Menu">
          {NAV.map(({ id, name }, i) => (
            <a key={id} href={`#${id}`} tabIndex={open ? 0 : -1} onClick={e => leave(e, id)} style={{ '--i': i } as React.CSSProperties}><span>{name}</span></a>
          ))}
        </nav>
      </div>
    </>
  );
};

export default React.memo(GoldenHeader);
