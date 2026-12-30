import type { ComponentType } from 'react';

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
const loader = (fetch: () => Promise<PageModule>): PageLoader => {
  const load: PageLoader = async () => {
    const loaded = await fetch();
    load.page = loaded.default;
    return loaded;
  };
  return load;
};

export const loadAquarium = loader(() => import('../pages/App'));
export const loadReef = loader(() => import('../pages/PixelApp'));
export const loadPond = loader(() => import('../pages/PondApp'));
export const loadShrine = loader(() => import('../pages/ShrineApp'));
export const loadSpace = loader(() => import('../pages/SpaceApp'));
export const loadSky = loader(() => import('../pages/SkyApp'));
export const loadHotpot = loader(() => import('../pages/HotpotApp'));
export const loadGolden = loader(() => import('../pages/GoldenApp'));
export const loadMoon = loader(() => import('../pages/MoonApp'));
export const loadHeist = loader(() => import('../pages/HeistApp'));
