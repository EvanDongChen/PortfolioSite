import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import { PerformanceProvider } from './contexts/PerformanceContext';
import { loadAquarium, loadReef, loadPond, loadShrine, loadSky, loadSpace, loadHotpot, loadGolden, loadMoon, loadHeist, PageLoader } from './lib/pageLoaders';
import { initAnalytics } from './lib/analytics';
import './index.css';

initAnalytics();

/**
 * A page that's there at once if its code has been fetched, as it has behind a
 * transition's cover, and a plain colour until it's in otherwise. React's own
 * `lazy` would do, but it leaves its fallback up for 300 ms however soon the code comes.
 */
const onDemand = (load: PageLoader, colour: string): React.FC => () => {
  const [Here, setHere] = useState(() => load.page);
  useEffect(() => {
    if (!Here) load().then(loaded => setHere(() => loaded.default));
  }, [Here]);
  return Here ? <Here /> : <div className={`min-h-screen ${colour}`} />;
};

// Every page's code is fetched when it's needed. A visit opens on deep space (see
// ThemeContext), whose files index.html asks for ahead of time (vite.config.ts).
const App = onDemand(loadAquarium, 'bg-[#000428]');
const PixelApp = onDemand(loadReef, 'bg-[#050d14]');
const PondApp = onDemand(loadPond, 'bg-[#0b1a14]');
const ShrineApp = onDemand(loadShrine, 'bg-[#0a1022]');
const SpaceApp = onDemand(loadSpace, 'bg-[#04030a]');
const SkyApp = onDemand(loadSky, 'bg-[#7eb8ea]');
const HotpotApp = onDemand(loadHotpot, 'bg-[#1e0406]');
const GoldenApp = onDemand(loadGolden, 'bg-[#ffe62a]');
const MoonApp = onDemand(loadMoon, 'bg-[#061a86]');
const HeistApp = onDemand(loadHeist, 'bg-[#e60012]');

const Page: React.FC = () => {
  const { isPixelMode, isPondMode, isShrineMode, isSpaceMode, isSkyMode, isHotpotMode, isGoldenMode, isMoonMode, isHeistMode } = useTheme();
  if (isHeistMode) return <HeistApp />;
  if (isMoonMode) return <MoonApp />;
  if (isGoldenMode) return <GoldenApp />;
  if (isHotpotMode) return <HotpotApp />;
  if (isSkyMode) return <SkyApp />;
  if (isSpaceMode) return <SpaceApp />;
  if (isShrineMode) return <ShrineApp />;
  if (isPondMode) return <PondApp />;
  if (isPixelMode) return <PixelApp />;
  return <App />;
};

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <PerformanceProvider>
      <ThemeProvider>
        <Page />
      </ThemeProvider>
    </PerformanceProvider>
  </React.StrictMode>
);
