import type { Layout } from '../stage';
import { buildScene } from './hotpot';

/** Builds hot pot scenes off the main thread; the surfel buffers come back transferred. */
self.onmessage = (e: MessageEvent<Layout & { id: number }>) => {
  const { id, w, h, page, hero } = e.data;
  const scene = buildScene(w, h, page, hero);
  (self as unknown as Worker).postMessage({ id, scene }, [scene.solid.buffer, scene.glow.buffer]);
};
