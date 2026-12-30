import React, { useCallback, useEffect, useRef, useState } from 'react';
import Scene from '../Scene';
import { MoonTitle } from './Lettering';
import MoonHeader from './MoonHeader';
import MoonHero from './MoonHero';
import Sea from './Sea';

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
        <Scene id="home" className="m-section"><MoonHero live={live} moon={moon} /></Scene>
        <Scene id="projects" className="m-section"><MoonTitle title="Projects" /></Scene>
        <Scene id="experience" className="m-section"><MoonTitle title="Experience" /></Scene>
        <Scene id="education" className="m-section"><MoonTitle title="Education" /></Scene>
        <Scene id="skills" className="m-section"><MoonTitle title="Skills" /></Scene>
        <Scene id="contact" className="m-section"><MoonTitle title="Get In Touch" /></Scene>
      </main>
    </>
  );
};

export default React.memo(MoonContent);
