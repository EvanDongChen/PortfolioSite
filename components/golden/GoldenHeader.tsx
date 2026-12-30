import React, { useEffect, useState } from 'react';
import { Ink } from './Lettering';
import { NAV, goTo } from './nav';

const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
/** What the calendar calls each part of the day, from the hour it starts. */
const TIMES: [number, string][] = [[0, 'Midnight'], [1, 'Late night'], [5, 'Early morning'], [8, 'Morning'], [12, 'Lunchtime'], [13, 'Afternoon'], [16, 'After school'], [18, 'Evening'], [22, 'Late night']];

/** Today, on the corner of the screen where such games keep it. */
const Calendar: React.FC = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  const hour = now.getHours();
  const time = [...TIMES].reverse().find(([from]) => hour >= from)?.[1];
  const day = now.getDay();
  return (
    <div className="g-calendar" aria-hidden="true">
      <div className="g-calendar-date">
        <b>{now.getMonth() + 1}</b><i /><b>{now.getDate()}</b>
        <span className={day === 0 ? 'is-sun' : day === 6 ? 'is-sat' : ''}>{DAYS[day]}</span>
      </div>
      <p>{time}</p>
    </div>
  );
};

/** Which section is under the middle of the screen. */
const useSection = () => {
  const [section, setSection] = useState('home');
  useEffect(() => {
    const seen = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) setSection(e.target.id);
    }, { rootMargin: '-45% 0px -54% 0px' });
    for (const { id } of NAV) { const el = document.getElementById(id); if (el) seen.observe(el); }
    return () => seen.disconnect();
  }, []);
  return section;
};

const GoldenHeader: React.FC = () => {
  const section = useSection();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', esc);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', esc); };
  }, [open]);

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
            <a key={id} href={`#${id}`} tabIndex={open ? 0 : -1} onClick={e => { document.body.style.overflow = ''; goTo(e, id); }} style={{ '--i': i } as React.CSSProperties}><span>{name}</span></a>
          ))}
        </nav>
      </div>
    </>
  );
};

export default React.memo(GoldenHeader);
