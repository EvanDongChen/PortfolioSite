import { useEffect, useLayoutEffect, useState } from 'react';
import { useRestoreScrollAfterSwitch } from '../contexts/ThemeContext';
import { markPageReady, whenUncovered } from './pageTransition';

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
    Promise.all([...arrival.faces.map(f => document.fonts?.load(f)), ...pictures]).catch(() => undefined).then(() => {
      if (gone) return;
      markPageReady();
      whenUncovered(() => { if (!gone) timer = window.setTimeout(() => setLive(true), arrival.curtainMs); });
    });
    return () => { gone = true; window.clearTimeout(timer); };
  }, [arrival]);
  return live;
};
