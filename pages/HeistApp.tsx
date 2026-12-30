import React from 'react';
import HeistContent from '../components/heist/HeistContent';
import { PERSON } from '../components/heist/HeistHero';
import PageHud from '../components/PageHud';
import { usePageEntrance } from '../lib/usePageEntrance';
import '../styles/heist-theme.css';

const ARRIVAL = {
  look: 'heist-theme',
  faces: ["16px 'Heist Slab'", "16px 'Heist Tall'", "900 16px 'Heist Black'"],
  pictures: [PERSON],
  curtainMs: 260,
};

const HeistApp: React.FC = () => {
  const live = usePageEntrance(ARRIVAL);
  return (
    <div className="h-page">
      <HeistContent live={live} />
      <PageHud />
    </div>
  );
};

export default HeistApp;
