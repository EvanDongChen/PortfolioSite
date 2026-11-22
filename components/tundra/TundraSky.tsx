import React, { useCallback, useMemo, useRef } from 'react';
import SurfelCanvas, { SurfelWorld } from '../SurfelCanvas';
import SurfelDebugPanel from '../SurfelDebugPanel';
import { CONFIG, TundraScene, buildScene, startSurge, stepWorld } from '../../lib/tundra/tundra';
import { callFox, dropStar, flipFox } from '../../lib/tundra/tundraLife';
import { Cam } from '../../lib/surfelKit';

const WORLD: SurfelWorld<TundraScene> = {
  config: CONFIG,
  build: buildScene,
  worker: () => new Worker(new URL('../../lib/tundra/tundraWorker.ts', import.meta.url), { type: 'module' }),
  step: stepWorld,
};

type Handle = { scene: TundraScene | null; cam: () => Cam; setSpeed: (s: number) => void } | null;

/** The aurora tundra behind the content, and its Konami-code debug panel. */
const TundraSky: React.FC<{ onReady: () => void }> = ({ onReady }) => {
  const handle = useRef<Handle>(null);
  const onView = useCallback((h: Handle) => { handle.current = h; }, []);
  const withScene = (fn: (scene: TundraScene, cam: Cam) => void) => () => {
    const h = handle.current;
    if (h?.scene) fn(h.scene, h.cam());
  };
  const groups = useMemo(() => [
    { heading: 'Events', actions: [{ label: 'Aurora surge', run: withScene(s => startSurge(s)) }] },
    {
      heading: 'The fox',
      actions: [
        { label: 'Call the fox', run: withScene(callFox) },
        { label: 'Drop the star', run: withScene(dropStar) },
        { label: 'Somersault', run: withScene(flipFox) },
      ],
    },
  ], []);
  const setSpeed = useCallback((s: number) => handle.current?.setSpeed(s), []);
  return (
    <>
      <SurfelCanvas world={WORLD} onReady={onReady} onView={onView} className="tundra-sky" devName="__tundra" />
      <SurfelDebugPanel title="Tundra" groups={groups} setSpeed={setSpeed} />
    </>
  );
};

export default TundraSky;
