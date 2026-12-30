import type React from 'react';

/** The page's sections, in the order they run. */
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
