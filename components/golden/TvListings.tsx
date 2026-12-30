import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { projects } from '../../data/portfolio';
import { Project } from '../../types';
import { track } from '../../lib/analytics';
import { getProjectLinkLabel } from '../../lib/projectLink';
import { LookName, LOOKS } from '../../lib/golden/scenes';
import { CodeIcon, ExternalLinkIcon } from '../Icons';
import Guide, { GENRES, Genre, channelOf } from './Guide';
import { NamePlate, SceneTitle } from './Lettering';
import SceneCanvas from './SceneCanvas';
import Television from './Television';

/** The look each programme goes out in; anything new takes the next in ROTA. */
const PROGRAMME: Record<string, LookName> = {
  'Gogh with the Flow': 'blue',
  'Blade & Brush': 'red',
  'The Wishing Terminal': 'black',
  'Rotten to the Core': 'green',
  'One Bad Apple': 'orange',
  HangyoPlop: 'pink',
  PokeMatch: 'yellow',
  'Show Me the Monet': 'green',
  Cramsino: 'purple',
  WitchDog: 'orange',
  'Money Mango': 'yellow',
  'Chord Breakers': 'purple',
};
const ROTA: LookName[] = ['blue', 'orange', 'pink', 'green', 'red', 'yellow', 'purple', 'black'];
const lookOf = (project: Project | null): LookName =>
  project ? PROGRAMME[project.title] ?? ROTA[projects.indexOf(project) % ROTA.length] : 'black';

/** Screens too narrow for the guide to stand beside the set: it opens over the page instead. */
const NARROW = '(max-width: 939px)';
const useNarrow = () => useSyncExternalStore(
  tell => { const q = window.matchMedia(NARROW); q.addEventListener('change', tell); return () => q.removeEventListener('change', tell); },
  () => window.matchMedia(NARROW).matches,
);

/** An arrow for changing the channel, on a black shard with a pale rim like the set's. */
const Flick: React.FC<{ way: 1 | -1; to?: Project; onFlick: () => void }> = ({ way, to, onFlick }) => (
  <button
    type="button"
    className={`g-flick ${way < 0 ? 'is-prev' : 'is-next'}`}
    onClick={onFlick}
    disabled={!to}
    aria-label={`${way < 0 ? 'Previous' : 'Next'} project${to ? `: ${to.title}` : ''}`}
    title={to?.title}
  >
    <svg viewBox="0 0 60 80" aria-hidden="true"><path d="M8 11 L54 5 L51 73 L5 76 Z" /><path d="M39 22 L20 40.5 L38 59" /></svg>
  </button>
);

interface Props {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  filteredProjects: Project[];
}

/**
 * The projects, as a night's television: a guide to pick from, the set they
 * come up on, and a panel about whatever is showing. The whole scene cuts to
 * the programme's own colours with it. The arrows by the set, the arrow keys,
 * its knobs and dial, and a swipe across it all flick through what the guide
 * is listing.
 */
const TvListings: React.FC<Props> = ({ searchTerm, setSearchTerm, filteredProjects }) => {
  const [title, setTitle] = useState(projects[0].title);
  const [turn, setTurn] = useState(0);
  const [tab, setTab] = useState<Genre | null>(null);
  const tv = useRef<HTMLDivElement>(null);
  const narrow = useNarrow();
  const sheet = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  const counts = useMemo(() => new Map(GENRES.map(({ id }) => [id, filteredProjects.filter(p => !id || p.genre === id).length])), [filteredProjects]);
  // A search that empties the tab looks through everything instead.
  const genre = counts.get(tab) ? tab : null;
  const on = useMemo(() => filteredProjects.filter(p => !genre || p.genre === genre), [filteredProjects, genre]);
  // A listing that leaves out what's showing moves on to its first.
  const showing = useMemo(() => on.find(p => p.title === title) ?? on[0] ?? null, [on, title]);
  const look = lookOf(showing);

  const tune = useCallback((to: Project, way: number) => {
    setTurn(way);
    setTitle(to.title);
    track(`project/${to.title}`, `Opened project: ${to.title}`);
  }, []);
  const at = showing ? on.indexOf(showing) : -1;
  const beside = (way: 1 | -1) => (on.length > 1 ? on[(at + way + on.length) % on.length] : undefined);
  const before = beside(-1), after = beside(1);
  const prev = useCallback(() => { if (before) tune(before, -1); }, [before, tune]);
  const next = useCallback(() => { if (after) tune(after, 1); }, [after, tune]);

  // Left and right flick through whenever the set is what's being looked at.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const at = document.activeElement, box = tv.current?.getBoundingClientRect();
      if (at instanceof HTMLInputElement || (at && at !== document.body && !at.closest('#projects'))) return;
      if (!box || box.top + box.height / 2 < 0 || box.top + box.height / 2 > window.innerHeight) return;
      if (document.documentElement.classList.contains('ui-hidden')) return;
      e.preventDefault();
      if (e.key === 'ArrowLeft') prev(); else next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prev, next]);

  const touch = useRef<{ x: number; y: number } | null>(null);
  const onDown = (e: React.PointerEvent) => { touch.current = e.pointerType === 'touch' ? { x: e.clientX, y: e.clientY } : null; };
  const onUp = (e: React.PointerEvent) => {
    const from = touch.current;
    touch.current = null;
    if (!from) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.4) { if (dx > 0) prev(); else next(); }
  };

  // The guide over the page, on a narrow screen. It opens on what's showing, not on the search, which would bring the keyboard up.
  useEffect(() => {
    const el = sheet.current;
    if (!open || !el) return;
    el.showModal();
    el.querySelector<HTMLElement>('[aria-pressed="true"].is-on')?.focus({ preventScroll: true });
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; el.close(); };
  }, [open]);
  useEffect(() => { if (!narrow) setOpen(false); }, [narrow]);
  const pick = useCallback((to: Project, way: number) => { if (to.title !== showing?.title) tune(to, way); }, [tune, showing]);

  const guide = (onPick: typeof pick) => (
    <Guide on={on} showing={showing} onPick={onPick} genre={genre} onGenre={setTab} counts={counts} searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
  );

  const label = showing ? getProjectLinkLabel(showing) : '';
  const LinkIcon = label === 'View Code' ? CodeIcon : ExternalLinkIcon;

  return (
    <>
      <SceneCanvas look={look} anchor={tv} anchorShare={0.56} rings edge="up" seed={2} />
      <div
        className="ui-content g-wrap g-listings"
        style={{ '--accent': LOOKS[look].accent, '--second': LOOKS[look].second } as React.CSSProperties}
      >
        <SceneTitle title="Projects" tape="TV Listings" />

        {!narrow && guide(pick)}

        <div className="g-stage">
          <div ref={tv} className="g-stage-tv" onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { touch.current = null; }}>
            <Television project={showing} channel={showing ? channelOf(showing) : 0} turn={turn} onPrev={prev} onNext={next} />
            {!narrow && <><Flick way={-1} to={before} onFlick={prev} /><Flick way={1} to={after} onFlick={next} /></>}
          </div>
          <h3 key={showing?.title ?? 'none'}><NamePlate text={showing?.title ?? 'No signal'} /></h3>
        </div>

        {narrow && (
          <div className="g-remote">
            <Flick way={-1} to={before} onFlick={prev} />
            <button type="button" className="g-remote-guide" onClick={() => setOpen(true)} aria-haspopup="dialog">
              <span>All projects</span>
              <small>{genre ? `${GENRES.find(g => g.id === genre)?.name}: ` : ''}{on.length ? `${at + 1} of ${on.length}` : 'none found'}</small>
            </button>
            <Flick way={1} to={after} onFlick={next} />
          </div>
        )}
        {narrow && (
          <dialog ref={sheet} className="g-guide-sheet" aria-label="All projects" onClose={() => setOpen(false)}>
            {open && (
              <>
                <header><b>All projects</b><button type="button" onClick={() => setOpen(false)} aria-label="Close"><i /><i /></button></header>
                {guide((to, way) => { pick(to, way); setOpen(false); })}
              </>
            )}
          </dialog>
        )}

        <div className="g-info" aria-live="polite">
          <div key={showing?.title ?? 'none'} className="g-panel g-info-panel">
            {showing ? (
              <>
                <p className="g-info-tab">{showing.featured ? 'Featured' : 'Now showing'}</p>
                <p className="g-info-text">{showing.description}</p>
                <ul className="g-tags" aria-label="Built with">
                  {showing.tags.map(tag => <li key={tag}>{tag}</li>)}
                </ul>
                <a className="g-cta" href={showing.codeUrl} target="_blank" rel="noopener noreferrer">
                  <LinkIcon className="w-6 h-6" />
                  <span>{label}</span>
                </a>
              </>
            ) : (
              <>
                <p className="g-info-tab">Off air</p>
                <p className="g-info-text">Nothing on matches “{searchTerm}”.</p>
                <button type="button" className="g-cta" onClick={() => setSearchTerm('')}><span>Clear search</span></button>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default React.memo(TvListings);
