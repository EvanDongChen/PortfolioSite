import React, { createContext, useState, useContext, useCallback, useLayoutEffect, ReactNode } from 'react';
import { loadAquarium, loadReef, loadPond, loadShrine, loadSky, loadSpace, loadHotpot, loadGolden, loadMoon, loadHeist } from '../lib/pageLoaders';
import { coverFirstLoad, movePage } from '../lib/pageTransition';
import { setStage } from '../lib/stage';
import { track } from '../lib/analytics';

type Theme = 'underwater' | 'deepsea';
/** The pages: the aquarium, the pixel reef, the pixel pond, the shrine forest, deep space, the sky islands, the hot pot, the golden channel, the full moon and the heist. */
export type Page = 'aquarium' | 'reef' | 'pond' | 'shrine' | 'space' | 'sky' | 'hotpot' | 'golden' | 'moon' | 'heist';

// Keep deep-sea support available while it is temporarily disabled in the UI.
export const DEEP_SEA_MODE_ENABLED = false;

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  /** The pixel ecosystem replaces the whole aquarium page while on. */
  isPixelMode: boolean;
  /** The pixel pond replaces whichever page was showing while on. */
  isPondMode: boolean;
  /** The shrine forest replaces whichever page was showing while on. */
  isShrineMode: boolean;
  /** Deep space replaces whichever page was showing while on. */
  isSpaceMode: boolean;
  /** The sky islands replace whichever page was showing while on. */
  isSkyMode: boolean;
  /** The hot pot replaces whichever page was showing while on. */
  isHotpotMode: boolean;
  /** The golden channel replaces whichever page was showing while on. */
  isGoldenMode: boolean;
  /** The full moon replaces whichever page was showing while on. */
  isMoonMode: boolean;
  /** The heist replaces whichever page was showing while on. */
  isHeistMode: boolean;
  /** Which page is showing, and switching to another; the transition ripples out from `origin` if given. */
  page: Page;
  setPage: (page: Page, origin?: { x: number; y: number }) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

/** The world every visit opens on; index.html preloads its lettering, so change that along with it. */
const firstPage = 'space' as Page;
// The 3D worlds build their scene before they can draw, so a visit that opens on one starts covered;
// the flat pages start covered so that their own way in can open on them.
if (['space', 'sky', 'hotpot', 'golden', 'moon', 'heist'].includes(firstPage)) coverFirstLoad(firstPage);
track(`world-start/${firstPage}`, `Opened on the ${firstPage}`);

/** The class each world has <html> wear. */
const LOOKS = ['pond-theme', 'shrine-theme', 'space-theme', 'sky-theme', 'hotpot-theme', 'golden-theme', 'moon-theme', 'heist-theme'];

// Switching pages remounts the content, so remember where the reader was.
let pendingScrollY: number | null = null;

/** The page's code and its lettering, fetched while the transition is covering the screen, or sooner if it looks like being picked. */
export const preparePage = async (page: Page) => {
  if (page === 'reef') {
    await loadReef();
    await Promise.all([document.fonts?.load("16px 'Press Start 2P'"), document.fonts?.load("16px 'VT323'")]);
  } else if (page === 'pond') {
    await loadPond();
    await Promise.all([document.fonts?.load("16px 'Pond Display'"), document.fonts?.load("16px 'Pond Label'")]);
  } else if (page === 'shrine') {
    await loadShrine();
    await Promise.all([document.fonts?.load("16px 'Shrine Display'"), document.fonts?.load("16px 'Shrine Label'")]);
  } else if (page === 'space') {
    await loadSpace();
    setStage('space');
    await Promise.all([document.fonts?.load("16px 'Space Display'"), document.fonts?.load("16px 'Space Label'")]);
  } else if (page === 'sky') {
    await loadSky();
    setStage('sky');
    await Promise.all([document.fonts?.load("italic 600 16px 'Sky Display'"), document.fonts?.load("italic 600 16px 'Sky Label'")]);
  } else if (page === 'hotpot') {
    await loadHotpot();
    setStage('hotpot');
    await Promise.all([document.fonts?.load("16px 'Hotpot Display'"), document.fonts?.load("16px 'Hotpot Label'")]);
  } else if (page === 'golden') {
    await loadGolden();
    await Promise.all([document.fonts?.load("16px 'Golden Title'"), document.fonts?.load("italic 700 16px 'Golden Plate'"), document.fonts?.load("italic 900 16px 'Golden Menu'")]);
  } else if (page === 'moon') {
    await loadMoon();
    await Promise.all([document.fonts?.load("900 16px 'Moon Menu'"), document.fonts?.load("16px 'Moon Wide'"), document.fonts?.load("700 16px 'Moon Label'")]);
  } else if (page === 'heist') {
    await loadHeist();
    await Promise.all([document.fonts?.load("16px 'Heist Slab'"), document.fonts?.load("16px 'Heist Tall'"), document.fonts?.load("900 16px 'Heist Black'")]);
  }
  else if (page === 'aquarium') await loadAquarium();
};

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<Theme>('underwater');
  // The reef stays on underneath every world but the aquarium, which is one click away in settings.
  const [isPixelMode, setIsPixelMode] = useState(true);
  const [isPondMode, setIsPondMode] = useState(firstPage === 'pond');
  const [isShrineMode, setIsShrineMode] = useState(firstPage === 'shrine');
  const [isSpaceMode, setIsSpaceMode] = useState(firstPage === 'space');
  const [isSkyMode, setIsSkyMode] = useState(firstPage === 'sky');
  const [isHotpotMode, setIsHotpotMode] = useState(firstPage === 'hotpot');
  const [isGoldenMode, setIsGoldenMode] = useState(firstPage === 'golden');
  const [isMoonMode, setIsMoonMode] = useState(firstPage === 'moon');
  const [isHeistMode, setIsHeistMode] = useState(firstPage === 'heist');

  const toggleTheme = () => {
    if (!DEEP_SEA_MODE_ENABLED) return;
    setTheme(prevTheme => (prevTheme === 'underwater' ? 'deepsea' : 'underwater'));
  };

  const page: Page = isHeistMode ? 'heist' : isMoonMode ? 'moon' : isGoldenMode ? 'golden' : isHotpotMode ? 'hotpot' : isSkyMode ? 'sky' : isSpaceMode ? 'space' : isShrineMode ? 'shrine' : isPondMode ? 'pond' : isPixelMode ? 'reef' : 'aquarium';

  // No page's look may outlive it (a hot reload can leave one behind). Each takes its own off as it goes: any sooner,
  // and the browser would lay the whole of the old page out again without it, only to throw it away.
  useLayoutEffect(() => {
    document.documentElement.classList.remove(...LOOKS.filter(look => look !== `${page}-theme`));
  }, [page]);

  const setPage = useCallback((next: Page, origin?: { x: number; y: number }) => {
    track(`world/${next}`, `Switched to the ${next}`);
    const swap = () => {
      pendingScrollY = window.scrollY;
      setIsPondMode(next === 'pond');
      setIsShrineMode(next === 'shrine');
      setIsSpaceMode(next === 'space');
      setIsSkyMode(next === 'sky');
      setIsHotpotMode(next === 'hotpot');
      setIsGoldenMode(next === 'golden');
      setIsMoonMode(next === 'moon');
      setIsHeistMode(next === 'heist');
      if (next === 'reef' || next === 'aquarium') setIsPixelMode(next === 'reef');
    };
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { swap(); return; }
    movePage({ to: next, origin, prepare: () => preparePage(next), swap });
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, isPixelMode, isPondMode, isShrineMode, isSpaceMode, isSkyMode, isHotpotMode, isGoldenMode, isMoonMode, isHeistMode, page, setPage }}>
      {children}
    </ThemeContext.Provider>
  );
};

/** Call once in each page so the reader lands where they were before a switch. */
export const useRestoreScrollAfterSwitch = () => {
  useLayoutEffect(() => {
    if (pendingScrollY === null) return;
    window.scrollTo(0, pendingScrollY);
    pendingScrollY = null;
  }, []);
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
