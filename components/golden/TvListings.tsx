import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { projects } from '../../data/portfolio';
import { Project } from '../../types';
import { track } from '../../lib/analytics';
import { getProjectLinkLabel } from '../../lib/projectLink';
import { LookName, LOOKS } from '../../lib/golden/scenes';
import { CodeIcon, ExternalLinkIcon, SearchIcon } from '../Icons';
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
const channelOf = (project: Project) => projects.indexOf(project) + 1;
const two = (n: number) => String(n).padStart(2, '0');

interface Props {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  filteredProjects: Project[];
}

/**
 * The projects, as a night's television: a listing to pick from, the set they
 * come up on, and a panel about whatever is showing. The whole scene cuts to
 * the programme's own colours with it.
 */
const TvListings: React.FC<Props> = ({ searchTerm, setSearchTerm, filteredProjects }) => {
  const [title, setTitle] = useState(projects[0].title);
  const [turn, setTurn] = useState(0);
  const tv = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  // A search that leaves out what's showing moves on to its first match.
  const showing = useMemo(
    () => filteredProjects.find(p => p.title === title) ?? filteredProjects[0] ?? null,
    [filteredProjects, title],
  );
  const look = lookOf(showing);

  const tune = useCallback((to: Project, way: number) => {
    setTurn(way);
    setTitle(to.title);
    track(`project/${to.title}`, `Opened project: ${to.title}`);
  }, []);
  const step = useCallback((way: 1 | -1) => {
    if (!showing || filteredProjects.length < 2) return;
    const n = filteredProjects.length;
    tune(filteredProjects[(filteredProjects.indexOf(showing) + way + n) % n], way);
  }, [showing, filteredProjects, tune]);
  const prev = useCallback(() => step(-1), [step]);
  const next = useCallback(() => step(1), [step]);

  // Keep the row in sight inside the listing, without ever scrolling the page.
  useEffect(() => {
    const ul = list.current, row = ul?.querySelector<HTMLElement>('[aria-pressed="true"]')?.parentElement;
    if (!ul || !row) return;
    const smooth = { behavior: 'smooth' } as const;
    if (ul.scrollWidth > ul.clientWidth + 2) ul.scrollTo({ left: row.offsetLeft - (ul.clientWidth - row.offsetWidth) / 2, ...smooth });
    else if (row.offsetTop < ul.scrollTop) ul.scrollTo({ top: row.offsetTop - 8, ...smooth });
    else if (row.offsetTop + row.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTo({ top: row.offsetTop + row.offsetHeight - ul.clientHeight + 8, ...smooth });
  }, [showing]);

  const onListKey = (e: React.KeyboardEvent) => {
    const way = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!way) return;
    e.preventDefault();
    const buttons = [...(list.current?.querySelectorAll('button') ?? [])];
    const to = (buttons.indexOf(document.activeElement as HTMLButtonElement) + way + buttons.length) % buttons.length;
    buttons[to]?.focus({ preventScroll: true });
    if (filteredProjects[to]) tune(filteredProjects[to], way);
  };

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

        <div className="g-guide">
          <label className="g-search">
            <SearchIcon className="w-5 h-5" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Search title or tech"
              aria-label="Search projects"
            />
          </label>
          <ul ref={list} onKeyDown={onListKey} aria-label="Projects">
            {filteredProjects.map(p => {
              const on = p === showing;
              return (
                <li key={p.title}>
                  <button
                    type="button"
                    aria-pressed={on}
                    className={on ? 'is-on' : ''}
                    onClick={() => { if (!on) tune(p, channelOf(p) > (showing ? channelOf(showing) : 0) ? 1 : -1); }}
                  >
                    <b>{two(channelOf(p))}</b>
                    <span>{p.title}</span>
                    {p.featured && <i className="g-star" role="img" aria-label="Featured" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="g-stage">
          <div ref={tv} className="g-stage-tv">
            <Television project={showing} channel={showing ? channelOf(showing) : 0} turn={turn} onPrev={prev} onNext={next} />
          </div>
          <h3 key={showing?.title ?? 'none'}><NamePlate text={showing?.title ?? 'No signal'} /></h3>
        </div>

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
