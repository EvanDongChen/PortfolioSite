import React, { Suspense, lazy, useState } from 'react';
import ReactDOM from 'react-dom/client';
import PixelApp from './pages/PixelApp';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import { PerformanceProvider } from './contexts/PerformanceContext';
import { loadAquarium, loadPond, loadShrine, loadSky, loadSpace, loadHotpot, loadGolden, loadMoon, loadHeist, PageLoader } from './lib/pageLoaders';
import { initAnalytics } from './lib/analytics';
import './index.css';

initAnalytics();

/**
 * A page that's there at once if its code has been fetched, as it has behind a
 * transition's cover. React's own `lazy` puts its fallback up first whatever
 * happens, and then leaves it up for 300 ms.
 */
const onDemand = (load: PageLoader): React.FC => {
  const Later = lazy(load);
  return () => {
    const [Here] = useState<React.ComponentType>(() => load.page ?? Later);
    return <Here />;
  };
};

// The reef is bundled with the entry; every other page's code is fetched when it's
// needed (a visit opens on deep space, see ThemeContext).
const App = onDemand(loadAquarium);
const PondApp = onDemand(loadPond);
const ShrineApp = onDemand(loadShrine);
const SpaceApp = onDemand(loadSpace);
const SkyApp = onDemand(loadSky);
const HotpotApp = onDemand(loadHotpot);
const GoldenApp = onDemand(loadGolden);
const MoonApp = onDemand(loadMoon);
const HeistApp = onDemand(loadHeist);

const Page: React.FC = () => {
  const { isPixelMode, isPondMode, isShrineMode, isSpaceMode, isSkyMode, isHotpotMode, isGoldenMode, isMoonMode, isHeistMode } = useTheme();
  if (isHeistMode) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#e60012]" />}>
        <HeistApp />
      </Suspense>
    );
  }
  if (isMoonMode) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#061a86]" />}>
        <MoonApp />
      </Suspense>
    );
  }
  if (isGoldenMode) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#ffe62a]" />}>
        <GoldenApp />
      </Suspense>
    );
  }
  if (isHotpotMode) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#1e0406]" />}>
        <HotpotApp />
      </Suspense>
    );
  }
  if (isSkyMode) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#7eb8ea]" />}>
        <SkyApp />
      </Suspense>
    );
  }
  if (isSpaceMode) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#04030a]" />}>
        <SpaceApp />
      </Suspense>
    );
  }
  if (isShrineMode) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#0a1022]" />}>
        <ShrineApp />
      </Suspense>
    );
  }
  if (isPondMode) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#0b1a14]" />}>
        <PondApp />
      </Suspense>
    );
  }
  if (isPixelMode) return <PixelApp />;
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#000428]" />}>
      <App />
    </Suspense>
  );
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
