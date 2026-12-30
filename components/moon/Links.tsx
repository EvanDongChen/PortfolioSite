import React from 'react';
import { roman } from '../../lib/moon/phase';
import { GENRES, Pick, ProjectBrowser, numberOf, useProjectList } from '../../lib/projectBrowser';
import { SearchIcon } from '../Icons';

/** A project's number, as the tarot counts, on a diamond. */
export const Diamond: React.FC<{ n: number }> = ({ n }) => <span className="m-diamond" aria-hidden="true"><b>{roman(n)}</b></span>;

/** The guide to the projects: a card for each, with its number, its picture and a word on what it is. */
const Links: React.FC<{ browser: ProjectBrowser; onPick: Pick }> = ({ browser, onPick }) => {
  const { on, showing, genre, setGenre, counts, searchTerm, setSearchTerm } = browser;
  const { list, onKeyDown, wayTo } = useProjectList(browser, onPick);
  return (
    <div className="m-guide">
      <label className="m-search">
        <SearchIcon className="w-5 h-5" />
        <input type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search title or tech" aria-label="Search projects" />
      </label>
      <div className="m-genres" role="group" aria-label="Kind of project">
        {GENRES.map(({ id, name }) => (
          <button key={name} type="button" aria-pressed={genre === id} disabled={!counts.get(id)} onClick={() => setGenre(id)}>
            <span>{name}</span> <small>{counts.get(id) ?? 0}</small>
          </button>
        ))}
      </div>
      <ul ref={list} onKeyDown={onKeyDown} aria-label="Projects">
        {on.map(p => (
          <li key={p.title}>
            <button type="button" aria-pressed={p === showing} onClick={() => onPick(p, wayTo(p))}>
              <Diamond n={numberOf(p)} />
              <span className="m-thumb"><img src={p.image} alt="" loading="lazy" decoding="async" draggable={false} /></span>
              <span className="m-row">
                <span className="m-row-title">{p.title}</span>
                <small>{p.description}</small>
              </span>
              {p.featured && <i className="m-star" role="img" aria-label="Featured" />}
            </button>
          </li>
        ))}
      </ul>
      {!on.length && <p className="m-guide-none">Nothing matches. <button type="button" onClick={() => setSearchTerm('')}>Clear search</button></p>}
    </div>
  );
};

export default Links;
