import React, { useCallback, useMemo, useRef } from 'react';
import SurfelCanvas, { SurfelWorld } from '../SurfelCanvas';
import SurfelDebugPanel from '../SurfelDebugPanel';
import { CONFIG, RuinsScene, buildScene, stepWorld } from '../../lib/ruins/ruins';
import { callPhoenix, circleAltar, clickAt, ignite, kindle, swoop } from '../../lib/ruins/ruinsLife';
import { inView } from '../../lib/surfelKit';
import { Cam } from '../../lib/surfelKit';

const WORLD: SurfelWorld<RuinsScene> = {
  config: CONFIG,
  build: buildScene,
  worker: () => new Worker(new URL('../../lib/ruins/ruinsWorker.ts', import.meta.url), { type: 'module' }),
  step: stepWorld,
  click: clickAt,
};

type Handle = { scene: RuinsScene | null; cam: () => Cam; setSpeed: (s: number) => void } | null;

/** The phoenix's jungle ruins behind the content, and its Konami-code debug panel. */
const RuinsSky: React.FC<{ onReady: () => void }> = ({ onReady }) => {
  const handle = useRef<Handle>(null);
  const onView = useCallback((h: Handle) => { handle.current = h; }, []);
  const withScene = (fn: (scene: RuinsScene, cam: Cam) => void) => () => {
    const h = handle.current;
    if (h?.scene) fn(h.scene, h.cam());
  };
  const groups = useMemo(() => [
    {
      heading: 'The phoenix',
      actions: [
        { label: 'Call the phoenix', run: withScene(callPhoenix) },
        { label: 'Circle an altar', run: withScene(circleAltar) },
        { label: 'Swoop at a plant', run: withScene(swoop) },
        { label: 'Burn and rebirth', run: withScene(s => { s.life.wantBurn = true; kindle(s); }) },
      ],
    },
    {
      heading: 'The jungle',
      actions: [
        { label: 'Set it alight', run: withScene((s, cam) => { s.plants.forEach((p, i) => { if (inView(s, cam, p.mid, 0) && Math.random() < 0.35) ignite(s, i); }); }) },
        { label: 'Grow it all back', run: withScene(s => { s.life.plants.forEach(st => { if (st.state !== 'green') { st.state = 'growing'; st.t = 0; } }); }) },
      ],
    },
  ], []);
  const setSpeed = useCallback((s: number) => handle.current?.setSpeed(s), []);
  return (
    <>
      <SurfelCanvas world={WORLD} onReady={onReady} onView={onView} className="ruins-sky" devName="__ruins" />
      <SurfelDebugPanel title="Ruins" groups={groups} setSpeed={setSpeed} />
    </>
  );
};

export default RuinsSky;
