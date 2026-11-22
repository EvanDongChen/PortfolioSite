import React, { useCallback, useMemo, useRef } from 'react';
import SurfelCanvas, { SurfelWorld } from '../SurfelCanvas';
import SurfelDebugPanel from '../SurfelDebugPanel';
import { CONFIG, CanyonScene, buildScene, stepWorld } from '../../lib/canyon/canyon';
import { callPhoenix, clickAt, kindle, rideThermal } from '../../lib/canyon/canyonLife';
import { Cam } from '../../lib/surfelKit';

const WORLD: SurfelWorld<CanyonScene> = {
  config: CONFIG,
  build: buildScene,
  worker: () => new Worker(new URL('../../lib/canyon/canyonWorker.ts', import.meta.url), { type: 'module' }),
  step: stepWorld,
  click: clickAt,
};

type Handle = { scene: CanyonScene | null; cam: () => Cam; setSpeed: (s: number) => void } | null;

/** The phoenix canyon behind the content, and its Konami-code debug panel. */
const CanyonSky: React.FC<{ onReady: () => void }> = ({ onReady }) => {
  const handle = useRef<Handle>(null);
  const onView = useCallback((h: Handle) => { handle.current = h; }, []);
  const withScene = (fn: (scene: CanyonScene, cam: Cam) => void) => () => {
    const h = handle.current;
    if (h?.scene) fn(h.scene, h.cam());
  };
  const groups = useMemo(() => [
    {
      heading: 'The phoenix',
      actions: [
        { label: 'Call the phoenix', run: withScene(callPhoenix) },
        { label: 'Ride a thermal', run: withScene(rideThermal) },
        { label: 'Burn and rebirth', run: withScene(s => { s.life.wantBurn = true; kindle(s); }) },
      ],
    },
  ], []);
  const setSpeed = useCallback((s: number) => handle.current?.setSpeed(s), []);
  return (
    <>
      <SurfelCanvas world={WORLD} onReady={onReady} onView={onView} className="canyon-sky" devName="__canyon" />
      <SurfelDebugPanel title="Canyon" groups={groups} setSpeed={setSpeed} />
    </>
  );
};

export default CanyonSky;
