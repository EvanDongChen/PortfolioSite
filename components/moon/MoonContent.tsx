import React from 'react';
import { NAV } from '../../lib/sections';
import Scene from '../Scene';

/** The portfolio, laid out for the moon page. */
const MoonContent: React.FC<{ live: boolean }> = ({ live }) => (
  <main data-live={live ? '' : undefined}>
    {NAV.map(({ id, name }) => <Scene key={id} id={id} className="m-section"><h2>{name}</h2></Scene>)}
  </main>
);

export default React.memo(MoonContent);
