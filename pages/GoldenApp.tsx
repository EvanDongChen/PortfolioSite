import React from 'react';
import GoldenContent from '../components/golden/GoldenContent';
import { LOGO } from '../components/golden/GoldenHero';
import PageHud from '../components/PageHud';
import { usePageEntrance } from '../lib/usePageEntrance';
import '../styles/golden-theme.css';

/** The title screen comes on part-way through the iris's opening. */
const ARRIVAL = {
  look: 'golden-theme',
  faces: ["16px 'Golden Title'", "italic 700 16px 'Golden Plate'", "italic 900 16px 'Golden Menu'"],
  pictures: [LOGO.src],
  curtainMs: 340,
};

/**
 * The golden channel: the portfolio as the opening of a stylish, very yellow
 * game about a town and its televisions. Not one of the pixel worlds: it's
 * flat graphic design in motion, with a layout of its own (components/golden)
 * in place of PortfolioContent, and its look in golden-theme.css.
 */
const GoldenApp: React.FC = () => {
  const live = usePageEntrance(ARRIVAL);
  return (
    <div className="g-page">
      <GoldenContent live={live} />
      <PageHud />
    </div>
  );
};

export default GoldenApp;
