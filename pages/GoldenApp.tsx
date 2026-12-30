import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import GoldenContent from '../components/golden/GoldenContent';
import BackToTopButton from '../components/BackToTopButton';
import HideUiButton from '../components/HideUiButton';
import PerformanceButton from '../components/PerformanceButton';
import PerformancePanel from '../components/PerformancePanel';
import ThemeSwitch from '../components/ThemeSwitch';
import { useRestoreScrollAfterSwitch } from '../contexts/ThemeContext';
import { filterProjects } from '../data/portfolio';
import { markPageReady, whenUncovered } from '../lib/pageTransition';
import { LOGO } from '../components/golden/GoldenHero';
import '../styles/golden-theme.css';

/** How far into the iris's opening the title screen comes on. */
const CURTAIN_MS = 340;

/**
 * The golden channel: the portfolio as the opening of a stylish, very yellow
 * game about a town and its televisions. Not one of the pixel worlds: it's
 * flat graphic design in motion, with a layout of its own (components/golden)
 * in place of PortfolioContent, and its look in golden-theme.css.
 */
const GoldenApp: React.FC = () => {
  useRestoreScrollAfterSwitch();
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.remove('pixel-theme');
    root.classList.add('golden-theme');
    return () => root.classList.remove('golden-theme');
  }, []);
  // Uncover it once its lettering and logo are in, so nothing flashes up in another face,
  // and bring the title screen on as the iris opens (lib/golden/iris.ts).
  const [live, setLive] = useState(false);
  useEffect(() => {
    let timer = 0;
    const faces = ["16px 'Golden Title'", "italic 700 16px 'Golden Plate'", "italic 900 16px 'Golden Menu'"];
    const logo = new Image();
    logo.src = LOGO.src;
    let gone = false;
    Promise.all([...faces.map(f => document.fonts?.load(f)), logo.decode()]).catch(() => undefined).then(() => {
      if (gone) return;
      markPageReady();
      whenUncovered(() => { if (!gone) timer = window.setTimeout(() => setLive(true), CURTAIN_MS); });
    });
    return () => { gone = true; window.clearTimeout(timer); };
  }, []);
  const [searchTerm, setSearchTerm] = useState('');
  const [isPerformancePanelOpen, setIsPerformancePanelOpen] = useState(false);
  const filteredProjects = useMemo(() => filterProjects(searchTerm), [searchTerm]);
  const togglePerformancePanel = useCallback(() => setIsPerformancePanelOpen(open => !open), []);
  const closePerformancePanel = useCallback(() => setIsPerformancePanelOpen(false), []);

  return (
    <div className="g-page">
      <GoldenContent live={live} searchTerm={searchTerm} setSearchTerm={setSearchTerm} filteredProjects={filteredProjects} />
      <BackToTopButton />
      <PerformanceButton isOpen={isPerformancePanelOpen} onToggle={togglePerformancePanel} />
      <PerformancePanel isOpen={isPerformancePanelOpen} onClose={closePerformancePanel} />
      <HideUiButton />
      <ThemeSwitch />
    </div>
  );
};

export default GoldenApp;
