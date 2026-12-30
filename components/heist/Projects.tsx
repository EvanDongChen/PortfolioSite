import React, { useRef } from 'react';
import { GENRES, useMedia, useProjectBrowser, useProjectSheet } from '../../lib/projectBrowser';
import { getProjectLinkLabel } from '../../lib/projectLink';
import { Project } from '../../types';
import { CodeIcon, ExternalLinkIcon } from '../Icons';
import Cards from './Cards';
import Files from './Files';
import Ransom from './Ransom';

/** Screens too narrow for the files to stand beside the wall: they open over the page instead. */
const NARROW = '(max-width: 939px)';

const Step: React.FC<{ way: 1 | -1; to?: Project; onStep: () => void }> = ({ way, to, onStep }) => (
  <button
    type="button"
    className={`h-step ${way < 0 ? 'is-prev' : 'is-next'}`}
    onClick={onStep}
    disabled={!to}
    aria-label={`${way < 0 ? 'Previous' : 'Next'} project${to ? `: ${to.title}` : ''}`}
    title={to?.title}
  >
    <svg viewBox="0 0 60 80" aria-hidden="true"><path d="M6 6 L56 36 L10 76 L22 42 Z" /></svg>
  </button>
);

/**
 * The projects as calling cards pinned to a wall: the files to pick from, the
 * card that's up, and what's to know about it. The arrows by it, the arrow keys
 * and a swipe across it step through whatever the files are listing.
 */
const Projects: React.FC = () => {
  const stage = useRef<HTMLDivElement>(null);
  const browser = useProjectBrowser(stage);
  const { on, showing, at, turn, before, after, pick, prev, next, swipe, genre, searchTerm, setSearchTerm } = browser;
  const narrow = useMedia(NARROW);
  const { sheet, open, setOpen } = useProjectSheet(narrow);

  const label = showing ? getProjectLinkLabel(showing) : '';
  const LinkIcon = label === 'View Code' ? CodeIcon : ExternalLinkIcon;
  const key = showing?.title ?? 'none';

  return (
    <div className="ui-content h-wrap h-case">
      {!narrow && <><i className="h-side h-side-edge" aria-hidden="true" /><i className="h-side" aria-hidden="true" /></>}
      <h2 className="h-title"><Ransom text="Projects" seed={2} rim /></h2>

      <div ref={stage} className="h-wall" {...swipe}>
        <Cards project={showing} turn={turn} />
        {!narrow && <><Step way={-1} to={before} onStep={prev} /><Step way={1} to={after} onStep={next} /></>}
      </div>

      {narrow && (
        <div className="h-remote">
          <Step way={-1} to={before} onStep={prev} />
          <button type="button" className="h-remote-files" onClick={() => setOpen(true)} aria-haspopup="dialog">
            <span>All projects</span>
            <small>{genre ? `${GENRES.find(g => g.id === genre)?.name}: ` : ''}{on.length ? `${at + 1} of ${on.length}` : 'none found'}</small>
          </button>
          <Step way={1} to={after} onStep={next} />
        </div>
      )}

      <div className="h-info" aria-live="polite">
        <h3 key={`${key} name`} className={key.length > 18 ? 'is-long' : ''}><Ransom text={showing?.title ?? 'Nothing found'} seed={4} rim tidy /></h3>
        <div key={key} className="h-box h-info-body">
          {showing ? (
            <>
              <p>{showing.description}</p>
              <ul className="h-tags" aria-label="Built with">{showing.tags.map(tag => <li key={tag}>{tag}</li>)}</ul>
              <a className="h-cta" href={showing.codeUrl} target="_blank" rel="noopener noreferrer"><LinkIcon className="w-6 h-6" /><span>{label}</span></a>
            </>
          ) : (
            <>
              <p>No project matches “{searchTerm}”.</p>
              <button type="button" className="h-cta" onClick={() => setSearchTerm('')}><span>Clear search</span></button>
            </>
          )}
        </div>
      </div>

      {!narrow && <Files browser={browser} onPick={pick} />}
      {narrow && (
        <dialog ref={sheet} className="h-files-sheet" aria-label="All projects" onClose={() => setOpen(false)}>
          {open && (
            <>
              <header><b>All projects</b><button type="button" onClick={() => setOpen(false)} aria-label="Close"><i /><i /></button></header>
              <Files browser={browser} onPick={(to, way) => { pick(to, way); setOpen(false); }} />
            </>
          )}
        </dialog>
      )}
    </div>
  );
};

export default React.memo(Projects);
