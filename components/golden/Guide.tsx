import React, { useEffect, useRef } from 'react';
import { projects } from '../../data/portfolio';
import { Project } from '../../types';
import { SearchIcon } from '../Icons';

export type Genre = NonNullable<Project['genre']>;
export const GENRES: { id: Genre | null; name: string }[] = [
  { id: null, name: 'All' },
  { id: 'game', name: 'Games' },
  { id: 'art', name: 'Art & sims' },
  { id: 'app', name: 'Apps & AI' },
];

export const channelOf = (project: Project) => projects.indexOf(project) + 1;
const two = (n: number) => String(n).padStart(2, '0');

interface Props {
  /** What's on the listing, after the search and the tabs. */
  on: Project[];
  showing: Project | null;
  onPick: (project: Project, way: number) => void;
  genre: Genre | null;
  onGenre: (genre: Genre | null) => void;
  /** How many each tab would list; `null` is all of them. */
  counts: Map<Genre | null, number>;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
}

/** The programme guide: what there is to watch, with a picture of each and a word on what it is. */
const Guide: React.FC<Props> = ({ on, showing, onPick, genre, onGenre, counts, searchTerm, setSearchTerm }) => {
  const list = useRef<HTMLUListElement>(null);
  const settled = useRef(false);

  // Keep the row in sight inside the listing, without ever scrolling the page.
  useEffect(() => {
    const ul = list.current, row = ul?.querySelector<HTMLElement>('[aria-pressed="true"]')?.parentElement;
    const behavior = settled.current ? 'smooth' : 'auto';
    settled.current = true;
    if (!ul || !row) return;
    if (row.offsetTop < ul.scrollTop) ul.scrollTo({ top: row.offsetTop - 8, behavior });
    else if (row.offsetTop + row.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTo({ top: row.offsetTop + row.offsetHeight - ul.clientHeight + 8, behavior });
  }, [showing, on.length]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const way = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!way) return;
    e.preventDefault();
    const buttons = [...(list.current?.querySelectorAll('button') ?? [])];
    const to = (buttons.indexOf(document.activeElement as HTMLButtonElement) + way + buttons.length) % buttons.length;
    buttons[to]?.focus({ preventScroll: true });
    if (on[to]) onPick(on[to], way);
  };

  return (
    <div className="g-guide">
      <label className="g-search">
        <SearchIcon className="w-5 h-5" />
        <input type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search title or tech" aria-label="Search projects" />
      </label>
      <div className="g-genres" role="group" aria-label="Kind of project">
        {GENRES.map(({ id, name }) => (
          <button key={name} type="button" aria-pressed={genre === id} disabled={!counts.get(id)} onClick={() => onGenre(id)}>
            {name} <small>{counts.get(id) ?? 0}</small>
          </button>
        ))}
      </div>
      <ul ref={list} onKeyDown={onKeyDown} aria-label="Projects">
        {on.map(p => {
          const playing = p === showing;
          return (
            <li key={p.title}>
              <button type="button" aria-pressed={playing} className={playing ? 'is-on' : ''} onClick={() => onPick(p, showing && channelOf(p) < channelOf(showing) ? -1 : 1)}>
                <span className="g-thumb"><img src={p.image} alt="" loading="lazy" decoding="async" draggable={false} /><b>{two(channelOf(p))}</b></span>
                <span className="g-row">
                  <span className="g-row-title">{p.title}</span>
                  <small>{p.description}</small>
                </span>
                {p.featured && <i className="g-star" role="img" aria-label="Featured" />}
              </button>
            </li>
          );
        })}
      </ul>
      {!on.length && <p className="g-guide-none">Nothing matches. <button type="button" onClick={() => setSearchTerm('')}>Clear search</button></p>}
    </div>
  );
};

export default Guide;
