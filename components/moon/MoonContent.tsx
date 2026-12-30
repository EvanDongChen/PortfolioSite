import React, { useCallback, useEffect, useRef, useState } from 'react';
import Scene from '../Scene';
import MoonHeader from './MoonHeader';
import MoonHero from './MoonHero';
import Projects from './Projects';
import Sea from './Sea';
import { Contact, Education, Experience, Skills } from './Sections';

/** The hour after midnight, or whenever the moon's pressed, everything turns. */
const useDarkHour = () => {
  const [dark, setDark] = useState(() => new Date().getHours() === 0);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark-hour', dark);
    return () => root.classList.remove('dark-hour');
  }, [dark]);
  return [dark, useCallback(() => setDark(d => !d), [])] as const;
};

/** The portfolio, sunk under a full moon: every section's a little deeper than the last. */
const MoonContent: React.FC<{ live: boolean }> = ({ live }) => {
  const moon = useRef<HTMLDivElement>(null);
  const [dark, toggleDark] = useDarkHour();
  return (
    <>
      <Sea moon={moon} dark={dark} />
      <MoonHeader dark={dark} onDark={toggleDark} />
      <main>
        <Scene id="home" className="m-section"><MoonHero live={live} moon={moon} dark={dark} /></Scene>
        <Scene id="projects" className="m-section"><Projects /></Scene>
        <Scene id="experience" className="m-section"><Experience /></Scene>
        <Scene id="education" className="m-section"><Education /></Scene>
        <Scene id="skills" className="m-section"><Skills /></Scene>
        <Scene id="contact" className="m-section"><Contact /></Scene>
      </main>
    </>
  );
};

export default React.memo(MoonContent);
