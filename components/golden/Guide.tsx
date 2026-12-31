import React from 'react';
import { GENRES, Pick, ProjectBrowser, numberOf, useProjectList } from '../../lib/projectBrowser';
import { SearchIcon } from '../Icons';

const two = (n: number) => String(n).padStart(2, '0');

/** The programme guide: what there is to watch, with a picture of each and a word on what it is. */
const Guide: React.FC<{ browser: ProjectBrowser; onPick: Pick }> = ({ browser, onPick }) => {
  const { on, showing, genre, setGenre, counts, searchTerm, setSearchTerm } = browser;
  const { list, onKeyDown, wayTo } = useProjectList(browser, onPick);

  return (
    <div className="g-guide">
      <label className="g-search">
        <SearchIcon className="w-5 h-5" />
        <input type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search title or tech" aria-label="Search projects" />
      </label>
      <div className="g-genres" role="group" aria-label="Kind of project">
        {GENRES.map(({ id, name }) => (
          <button key={name} type="button" aria-pressed={genre === id} disabled={!counts.get(id)} onClick={() => setGenre(id)}>
            {name} <small>{counts.get(id) ?? 0}</small>
          </button>
        ))}
      </div>
      <ul ref={list} onKeyDown={onKeyDown} aria-label="Projects">
        {on.map(p => {
          const playing = p === showing;
          return (
            <li key={p.title}>
              <button type="button" aria-pressed={playing} className={playing ? 'is-on' : ''} onClick={() => onPick(p, wayTo(p))}>
                <span className="g-thumb"><img src={p.image} alt="" loading="lazy" decoding="async" draggable={false} /><b>{two(numberOf(p))}</b></span>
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
