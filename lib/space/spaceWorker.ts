import type { Layout } from '../stage';
import { Builder, buildScene } from './space';

/**
 * Builds space scenes off the main thread; the surfel buffers come back transferred.
 * The first screen's part comes first, then `more`: the surfels of everything further down.
 */
self.onmessage = (e: MessageEvent<Layout & { id: number }>) => {
  const { id, w, h, page } = e.data;
  const further: ((B: Builder) => void)[] = [];
  const scene = buildScene(w, h, page, undefined, further);
  (self as unknown as Worker).postMessage({ id, scene }, [scene.solid.buffer, scene.glow.buffer]);
  const rest = new Builder();
  for (const add of further) add(rest);
  const more = rest.solid.done();
  (self as unknown as Worker).postMessage({ id, more }, [more.buffer]);
};
