import { useEffect, useLayoutEffect, useState } from 'react';
import { useRestoreScrollAfterSwitch } from '../contexts/ThemeContext';
import { isCovered, markPageReady, whenUncovered } from './pageTransition';

/** What a flat page needs before it can be looked at. */
export interface Arrival {
  /** The class it puts on <html>, which its styles are scoped under. */
  look: string;
  /** Its lettering, as CSS fonts, and its pictures: it isn't uncovered until they're in. */
  faces: string[];
  pictures?: string[];
  /** How far into the uncovering its opening scene comes on. */
  curtainMs: number;
}

const frame = () => new Promise<void>(resolve => { requestAnimationFrame(() => resolve()); setTimeout(resolve, 250); });
/** A section is noticed in the first frame, dressed in the second and drawn in the third. */
const FRAMES_EACH = 3;
const MAX_REHEARSAL_MS = 900;

/**
 * Runs through the page once while the curtain's down, everything in its place
 * (`rehearsing` on <html>, in index.css, holds the entrances). The browser works
 * out how to draw a thing the first time it's on screen, up to a tenth of a
 * second for a busy section, and that's a stutter if somebody's scrolling. It
 * keeps what it's worked out, so it's only the first visit that needs this.
 */
const rehearse = async (look: string) => {
  if (!isCovered() || document.hidden) return;
  const done = `rehearsed-${look}`;
  try {
    if (localStorage.getItem(done)) return;
    localStorage.setItem(done, '1');
  } catch { /* No storage: it's gone through every time. */ }
  const root = document.documentElement, from = window.scrollY, start = performance.now();
  root.classList.add('rehearsing');
  for (const section of document.querySelectorAll('main > section')) {
    if (performance.now() - start > MAX_REHEARSAL_MS) break;
    window.scrollTo({ top: section.getBoundingClientRect().top + window.scrollY, behavior: 'instant' });
    for (let i = 0; i < FRAMES_EACH; i++) await frame();
  }
  window.scrollTo({ top: from, behavior: 'instant' });
  // The sections have to have gone off again before their entrances are let go.
  await frame();
  await frame();
  root.classList.remove('rehearsing');
};

/**
 * A flat page's arrival: puts its look on, tells the transition once nothing
 * would flash up half-dressed, and turns true when it's being uncovered and
 * the opening scene should come on. Pass a constant.
 */
export const usePageEntrance = (arrival: Arrival) => {
  useRestoreScrollAfterSwitch();
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.remove('pixel-theme');
    root.classList.add(arrival.look);
    return () => root.classList.remove(arrival.look);
  }, [arrival]);
  const [live, setLive] = useState(false);
  useEffect(() => {
    let timer = 0, gone = false;
    const pictures = (arrival.pictures ?? []).map(src => { const img = new Image(); img.src = src; return img.decode(); });
    Promise.all([...arrival.faces.map(f => document.fonts?.load(f)), ...pictures]).catch(() => undefined).then(() => (gone ? undefined : rehearse(arrival.look))).then(() => {
      if (gone) return;
      markPageReady();
      whenUncovered(() => { if (!gone) timer = window.setTimeout(() => setLive(true), arrival.curtainMs); });
    });
    return () => { gone = true; window.clearTimeout(timer); };
  }, [arrival]);
  return live;
};
