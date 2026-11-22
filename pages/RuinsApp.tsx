import React, { useEffect, useLayoutEffect, useMemo, useState, useCallback } from 'react';
import PortfolioContent from '../components/PortfolioContent';
import RuinsSky from '../components/ruins/RuinsSky';
import BackToTopButton from '../components/BackToTopButton';
import ThemeSwitch from '../components/ThemeSwitch';
import PerformanceButton from '../components/PerformanceButton';
import PerformancePanel from '../components/PerformancePanel';
import DiveCard from '../components/DiveCard';
import { RUINS_COLORS } from '../lib/themeColors';
import { filterProjects, experiences, education, skills } from '../data/portfolio';
import { useRestoreScrollAfterSwitch } from '../contexts/ThemeContext';
import { markPageReady } from '../lib/pageTransition';
import '../styles/pixel-theme.css';
import '../styles/ruins-theme.css';

const BLINK_MS = 600;
const HERO_EXTRA = <DiveCard />;

/**
 * The portfolio over temple ruins in a jungle at twilight, where a phoenix
 * glides between the ruins, sets the jungle alight as it passes (the plants
 * burn and later grow back) and is reborn from the fire altars, a real 3D
 * scene rendered as pixel art. It shares the reef page's pixel UI
 * (pixel-theme.css), re-coloured and re-lettered by ruins-theme.css.
 */
const RuinsApp: React.FC = () => {
  useRestoreScrollAfterSwitch();
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add('pixel-theme', 'ruins-theme');
    return () => root.classList.remove('pixel-theme', 'ruins-theme');
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    const timer = window.setInterval(() => root.toggleAttribute('data-blink-off'), BLINK_MS);
    return () => {
      window.clearInterval(timer);
      root.removeAttribute('data-blink-off');
    };
  }, []);
  const [searchTerm, setSearchTerm] = useState('');
  const [isPerformancePanelOpen, setIsPerformancePanelOpen] = useState(false);
  const filteredProjects = useMemo(() => filterProjects(searchTerm), [searchTerm]);
  const togglePerformancePanel = useCallback(() => setIsPerformancePanelOpen(open => !open), []);
  const closePerformancePanel = useCallback(() => setIsPerformancePanelOpen(false), []);

  return (
    <div className="relative min-h-screen text-white overflow-x-hidden bg-[#14283a]">
      <RuinsSky onReady={markPageReady} />
      <PortfolioContent
        theme="underwater"
        colors={RUINS_COLORS}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        filteredProjects={filteredProjects}
        experiences={experiences}
        education={education}
        skills={skills}
        showSandDune={false}
        heroExtra={HERO_EXTRA}
      />
      <BackToTopButton />
      <PerformanceButton isOpen={isPerformancePanelOpen} onToggle={togglePerformancePanel} />
      <PerformancePanel isOpen={isPerformancePanelOpen} onClose={closePerformancePanel} />
      <ThemeSwitch />
    </div>
  );
};

export default RuinsApp;
