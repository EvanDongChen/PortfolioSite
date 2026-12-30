import type { ComponentType } from 'react';
import { setStage } from './stage';

type PageModule = { default: ComponentType };
export interface PageLoader {
  (): Promise<PageModule>;
  /** The page itself, once its code is in. */
  page?: ComponentType;
}

/**
 * Fetches each lazy page, so index.tsx can render it and the page transition can
 * load it ahead of time, behind the cover.
 */
const loader = (page: string, fetch: () => Promise<PageModule>): PageLoader => {
  const load: PageLoader = async () => {
    const loaded = await fetch();
    load.page = loaded.default;
    setStage(page);
    return loaded;
  };
  return load;
};

export const loadAquarium = loader('aquarium', () => import('../pages/App'));
export const loadReef = loader('reef', () => import('../pages/PixelApp'));
export const loadPond = loader('pond', () => import('../pages/PondApp'));
export const loadShrine = loader('shrine', () => import('../pages/ShrineApp'));
export const loadSpace = loader('space', () => import('../pages/SpaceApp'));
export const loadSky = loader('sky', () => import('../pages/SkyApp'));
export const loadHotpot = loader('hotpot', () => import('../pages/HotpotApp'));
export const loadGolden = loader('golden', () => import('../pages/GoldenApp'));
export const loadMoon = loader('moon', () => import('../pages/MoonApp'));
export const loadHeist = loader('heist', () => import('../pages/HeistApp'));
