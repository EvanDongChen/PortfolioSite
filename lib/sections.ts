import type React from 'react';
import { useEffect, useState } from 'react';

/** The flat pages' sections, in the order they run. */
export const NAV = [
  { id: 'home', name: 'Home' },
  { id: 'projects', name: 'Projects' },
  { id: 'experience', name: 'Experience' },
  { id: 'education', name: 'Education' },
  { id: 'skills', name: 'Skills' },
  { id: 'contact', name: 'Contact' },
];

export const goTo = (e: React.MouseEvent, id: string) => {
  e.preventDefault();
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
};

/** Which section is under the middle of the screen. */
export const useSection = () => {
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

/** A menu over the whole screen, for the narrow ones: Escape closes it, and the page under it holds still. */
export const useMenu = () => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', esc);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', esc); };
  }, [open]);
  /** For its links: the page has to be free to move before it can be scrolled. */
  const leave = (e: React.MouseEvent, id: string) => { document.body.style.overflow = ''; goTo(e, id); };
  return { open, setOpen, leave };
};
