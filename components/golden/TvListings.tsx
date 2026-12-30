import React, { useRef } from 'react';
import { projects } from '../../data/portfolio';
import { Project } from '../../types';
import { LookName, LOOKS } from '../../lib/golden/scenes';
import { GENRES, numberOf, useMedia, useProjectBrowser, useProjectSheet } from '../../lib/projectBrowser';
import { getProjectLinkLabel } from '../../lib/projectLink';
import { CodeIcon, ExternalLinkIcon } from '../Icons';
import Guide from './Guide';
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

/**
 * The projects, as a night's television: a guide to pick from, the set they
 * come up on, and a panel about whatever is showing. The whole scene cuts to
 * the programme's own colours with it. The arrows by the set, the arrow keys,
 * its knobs and dial, and a swipe across it all flick through what the guide
 * is listing.
 */
const TvListings: React.FC = () => {
  const tv = useRef<HTMLDivElement>(null);
  const browser = useProjectBrowser(tv);
  const { on, showing, at, turn, before, after, pick, prev, next, swipe, genre, searchTerm, setSearchTerm } = browser;
  const look = lookOf(showing);
  const narrow = useMedia(NARROW);
  const { sheet, open, setOpen } = useProjectSheet(narrow);

  const label = showing ? getProjectLinkLabel(showing) : '';
  const LinkIcon = label === 'View Code' ? CodeIcon : ExternalLinkIcon;

  return (
    <>
      <SceneCanvas look={look} anchor={tv} anchorShare={0.56} rings edge="up" seed={2} />
      <div
        className="ui-content g-wrap g-listings"
        style={{ '--accent': LOOKS[look].accent, '--second': LOOKS[look].second } as React.CSSProperties}
      >
        <SceneTitle title="Projects" />

        {!narrow && <Guide browser={browser} onPick={pick} />}

        <div className="g-stage">
          <div ref={tv} className="g-stage-tv" {...swipe}>
            <Television project={showing} channel={showing ? numberOf(showing) : 0} turn={turn} onPrev={prev} onNext={next} />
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
                <Guide browser={browser} onPick={(to, way) => { pick(to, way); setOpen(false); }} />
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
