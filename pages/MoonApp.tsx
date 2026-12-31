import React from 'react';
import MoonContent from '../components/moon/MoonContent';
import { PERSON } from '../components/moon/MoonHero';
import PageHud from '../components/PageHud';
import { usePageEntrance } from '../lib/usePageEntrance';
import '../styles/moon-theme.css';

const ARRIVAL = {
  look: 'moon-theme',
  faces: ["900 16px 'Moon Menu'", "16px 'Moon Wide'", "700 16px 'Moon Label'"],
  pictures: [PERSON],
  curtainMs: 260,
};

const MoonApp: React.FC = () => {
  const live = usePageEntrance(ARRIVAL);
  return (
    <div className="m-page">
      <MoonContent live={live} />
      <PageHud />
    </div>
  );
};

export default MoonApp;
