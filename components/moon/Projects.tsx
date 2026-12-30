import React, { useEffect, useRef } from 'react';
import { usePerformance } from '../../contexts/PerformanceContext';
import { GENRES, numberOf, useMedia, useProjectBrowser, useProjectSheet } from '../../lib/projectBrowser';
import { getProjectLinkLabel } from '../../lib/projectLink';
import { Project } from '../../types';
import { CodeIcon, ExternalLinkIcon } from '../Icons';
import { MoonTitle, StarRing } from './Lettering';
import Links, { Diamond } from './Links';
import Pane from './Pane';

/** Screens too narrow for the guide to stand beside the card: it opens over the page instead. */
const NARROW = '(max-width: 939px)';

const Step: React.FC<{ way: 1 | -1; to?: Project; onStep: () => void }> = ({ way, to, onStep }) => (
  <button
    type="button"
    className={`m-step ${way < 0 ? 'is-prev' : 'is-next'}`}
    onClick={onStep}
    disabled={!to}
    aria-label={`${way < 0 ? 'Previous' : 'Next'} project${to ? `: ${to.title}` : ''}`}
    title={to?.title}
  >
    <svg viewBox="0 0 40 80" aria-hidden="true"><path d="M3 4 L37 38 L9 77 L19 39 Z" /></svg>
  </button>
);

/** Leans the card towards the cursor, while it's anywhere near. */
const useLean = (card: React.RefObject<HTMLElement | null>) => {
  const { reducedMotion } = usePerformance();
  useEffect(() => {
    const el = card.current;
    if (!el || reducedMotion) return;
    let raf = 0, x = 0, y = 0, tx = 0, ty = 0;
    const frame = () => {
      x += (tx - x) * 0.1;
      y += (ty - y) * 0.1;
      el.style.setProperty('--lx', x.toFixed(4));
      el.style.setProperty('--ly', y.toFixed(4));
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(frame) : 0;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const box = el.parentElement?.getBoundingClientRect();
      if (!box || box.bottom < 0 || box.top > window.innerHeight) return;
      tx = Math.max(-1, Math.min(1, ((e.clientX - box.left) / box.width) * 2 - 1));
      ty = Math.max(-1, Math.min(1, ((e.clientY - box.top) / box.height) * 2 - 1));
      if (!raf) raf = requestAnimationFrame(frame);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', onMove); };
  }, [card, reducedMotion]);
};

/**
 * The projects as the major arcana: a guide to pick from, one big card, and
 * what's to know about it. Choosing another breaks the glass in the card, which
 * comes back together as the one chosen. The arrows by it, the arrow keys and a
 * swipe across it step through what the guide is listing.
 */
const Projects: React.FC = () => {
  const stage = useRef<HTMLDivElement>(null), card = useRef<HTMLDivElement>(null);
  const browser = useProjectBrowser(stage);
  const { on, showing, at, turn, before, after, pick, prev, next, swipe, genre, searchTerm, setSearchTerm } = browser;
  const narrow = useMedia(NARROW);
  const { sheet, open, setOpen } = useProjectSheet(narrow);
  useLean(card);

  const label = showing ? getProjectLinkLabel(showing) : '';
  const LinkIcon = label === 'View Code' ? CodeIcon : ExternalLinkIcon;
  const key = showing?.title ?? 'none';

  return (
    <div className="ui-content m-wrap m-arcana">
      <MoonTitle title="Projects" />
      {!narrow && <Links browser={browser} onPick={pick} />}

      <div ref={stage} className="m-stage" {...swipe}>
        <StarRing />
        <div ref={card} className={`m-card ${showing ? '' : 'is-empty'}`}>
          <Pane project={showing} turn={turn} />
          <i className="m-card-frame" aria-hidden="true" />
          {showing && <Diamond n={numberOf(showing)} />}
        </div>
        {!narrow && <><Step way={-1} to={before} onStep={prev} /><Step way={1} to={after} onStep={next} /></>}
      </div>

      {narrow && (
        <div className="m-remote">
          <Step way={-1} to={before} onStep={prev} />
          <button type="button" className="m-remote-guide" onClick={() => setOpen(true)} aria-haspopup="dialog">
            <span>All projects</span>
            <small>{genre ? `${GENRES.find(g => g.id === genre)?.name}: ` : ''}{on.length ? `${at + 1} of ${on.length}` : 'none found'}</small>
          </button>
          <Step way={1} to={after} onStep={next} />
        </div>
      )}
      {narrow && (
        <dialog ref={sheet} className="m-guide-sheet" aria-label="All projects" onClose={() => setOpen(false)}>
          {open && (
            <>
              <header><b>All projects</b><button type="button" onClick={() => setOpen(false)} aria-label="Close"><i /><i /></button></header>
              <Links browser={browser} onPick={(to, way) => { pick(to, way); setOpen(false); }} />
            </>
          )}
        </dialog>
      )}

      <div className="m-info" aria-live="polite">
        <h3 key={`${key} name`}><span>{showing?.title ?? 'Nothing found'}</span></h3>
        <div key={key} className="m-info-body">
          {showing ? (
            <>
              <p>{showing.description}</p>
              <div>
                <ul className="m-tags" aria-label="Built with">{showing.tags.map(tag => <li key={tag}>{tag}</li>)}</ul>
                <a className="m-cta" href={showing.codeUrl} target="_blank" rel="noopener noreferrer"><LinkIcon className="w-6 h-6" /><span>{label}</span></a>
              </div>
            </>
          ) : (
            <>
              <p>No project matches “{searchTerm}”.</p>
              <div><button type="button" className="m-cta" onClick={() => setSearchTerm('')}><span>Clear search</span></button></div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default React.memo(Projects);
