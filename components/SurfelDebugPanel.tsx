import React, { useEffect, useState } from 'react';

/** A button on the panel: what it says and what it does. */
export interface DebugAction { label: string; run: () => void }

// ↑ ↑ ↓ ↓ ← → ← → B A, as on the other pages.
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
const SPEEDS = [1, 2, 4];

interface SurfelDebugPanelProps {
  title: string;
  /** Groups of buttons, by heading. */
  groups: { heading: string; actions: DebugAction[] }[];
  setSpeed: (speed: number) => void;
}

/** A hidden panel for starting a surfel world's events and calling its creatures, revealed by typing the Konami code; Esc closes it. */
const SurfelDebugPanel: React.FC<SurfelDebugPanelProps> = ({ title, groups, setSpeed }) => {
  const [open, setOpen] = useState(false);
  const [speed, setShownSpeed] = useState(1);

  useEffect(() => {
    let progress = 0;
    const handleKey = (e: KeyboardEvent) => {
      if ((e.target as Element | null)?.closest('input, textarea, select')) return;
      if (e.key === 'Escape') { setOpen(false); return; }
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      progress = key === KONAMI[progress] ? progress + 1 : key === KONAMI[0] ? 1 : 0;
      if (progress === KONAMI.length) { progress = 0; setOpen(o => !o); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  if (!open) return null;
  const changeSpeed = (s: number) => { setShownSpeed(s); setSpeed(s); };

  return (
    <section className="reef-debug pond-debug fixed left-8 bottom-24 z-[70] w-80" data-reef-ui aria-label={`${title} debug tools`}>
      <header className="reef-debug-header">
        <span>{title} debug</span>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close debug tools">×</button>
      </header>
      {groups.map(g => (
        <React.Fragment key={g.heading}>
          <p className="reef-debug-label">{g.heading}</p>
          <div className="reef-debug-events">
            {g.actions.map(a => <button key={a.label} type="button" onClick={a.run}>{a.label}</button>)}
          </div>
        </React.Fragment>
      ))}
      <p className="reef-debug-label">Simulation speed</p>
      <div className="reef-debug-speed" role="radiogroup" aria-label="Simulation speed">
        {SPEEDS.map(s => (
          <button key={s} type="button" role="radio" aria-checked={speed === s} onClick={() => changeSpeed(s)}>{s}×</button>
        ))}
      </div>
    </section>
  );
};

export default SurfelDebugPanel;
