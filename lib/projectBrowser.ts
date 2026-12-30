import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { filterProjects, projects } from '../data/portfolio';
import { Project } from '../types';
import { track } from './analytics';

/**
 * Browsing the projects, for the flat pages: each has a stage of its own that
 * one project is up on, and a guide beside it (searched, tabbed, with the
 * arrow keys) to pick from. The looks are theirs; the working is here.
 */

export type Genre = NonNullable<Project['genre']>;
export const GENRES: { id: Genre | null; name: string }[] = [
  { id: null, name: 'All' },
  { id: 'game', name: 'Games' },
  { id: 'art', name: 'Art & sims' },
  { id: 'app', name: 'Apps & AI' },
];

/** A project's place among them all, counting from 1. */
export const numberOf = (project: Project) => projects.indexOf(project) + 1;

/** Whether a media query holds, kept up to date. */
export const useMedia = (query: string) => useSyncExternalStore(
  tell => { const q = window.matchMedia(query); q.addEventListener('change', tell); return () => q.removeEventListener('change', tell); },
  () => window.matchMedia(query).matches,
);

/** Puts one project up; `way` is which way through the list it lies. */
export type Pick = (to: Project, way: number) => void;

/** What's listed, what's up, and the ways of moving through them: `stage` is where swipes and the arrow keys count. */
export const useProjectBrowser = (stage: React.RefObject<HTMLElement | null>) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [tab, setGenre] = useState<Genre | null>(null);
  const [title, setTitle] = useState(projects[0].title);
  const [turn, setTurn] = useState(0);

  const found = useMemo(() => filterProjects(searchTerm), [searchTerm]);
  /** How many each tab would list. */
  const counts = useMemo(() => new Map(GENRES.map(({ id }) => [id, found.filter(p => !id || p.genre === id).length])), [found]);
  // A search that empties the tab looks through everything instead.
  const genre = counts.get(tab) ? tab : null;
  const on = useMemo(() => found.filter(p => !genre || p.genre === genre), [found, genre]);
  // A listing that leaves out what's showing moves on to its first.
  const showing = useMemo(() => on.find(p => p.title === title) ?? on[0] ?? null, [on, title]);

  const pick = useCallback<Pick>((to, way) => {
    if (to === showing) return;
    setTurn(way);
    setTitle(to.title);
    track(`project/${to.title}`, `Opened project: ${to.title}`);
  }, [showing]);
  const at = showing ? on.indexOf(showing) : -1;
  const beside = (way: 1 | -1) => (on.length > 1 ? on[(at + way + on.length) % on.length] : undefined);
  const before = beside(-1), after = beside(1);
  const prev = useCallback(() => { if (before) pick(before, -1); }, [before, pick]);
  const next = useCallback(() => { if (after) pick(after, 1); }, [after, pick]);

  // Left and right step through whenever the stage is what's being looked at.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const box = stage.current?.getBoundingClientRect();
      // Wherever the focus is (the menu link that led here keeps it), unless it's somewhere arrows already mean something.
      if (document.activeElement?.matches('input, textarea, select, [contenteditable]')) return;
      if (!box || box.top + box.height / 2 < 0 || box.top + box.height / 2 > window.innerHeight) return;
      if (document.documentElement.classList.contains('ui-hidden')) return;
      e.preventDefault();
      if (e.key === 'ArrowLeft') prev(); else next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prev, next, stage]);

  const touch = useRef<{ x: number; y: number } | null>(null);
  /** For the stage: a swipe across it steps through too. */
  const swipe = {
    onPointerDown: (e: React.PointerEvent) => { touch.current = e.pointerType === 'touch' ? { x: e.clientX, y: e.clientY } : null; },
    onPointerUp: (e: React.PointerEvent) => {
      const from = touch.current;
      touch.current = null;
      if (!from) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.4) { if (dx > 0) prev(); else next(); }
    },
    onPointerCancel: () => { touch.current = null; },
  };

  return { searchTerm, setSearchTerm, genre, setGenre, counts, on, showing, at, turn, before, after, pick, prev, next, swipe };
};
export type ProjectBrowser = ReturnType<typeof useProjectBrowser>;

/** For the guide's list: what's showing stays in sight inside it (never scrolling the page), and the arrow keys walk down it. */
export const useProjectList = ({ on, showing }: ProjectBrowser, onPick: Pick) => {
  const list = useRef<HTMLUListElement>(null);
  const settled = useRef(false);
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
  /** Which way a row lies from what's showing. */
  const wayTo = (to: Project) => (showing && numberOf(to) < numberOf(showing) ? -1 : 1);
  return { list, onKeyDown, wayTo };
};

/** The guide over the page as a `<dialog>`, on screens too `narrow` for it to stand beside the stage. */
export const useProjectSheet = (narrow: boolean) => {
  const sheet = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const el = sheet.current;
    if (!open || !el) return;
    el.showModal();
    // It opens on what's showing, not on the search, which would bring the keyboard up.
    el.querySelector<HTMLElement>('li [aria-pressed="true"]')?.focus({ preventScroll: true });
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; el.close(); };
  }, [open]);
  useEffect(() => { if (!narrow) setOpen(false); }, [narrow]);
  return { sheet, open, setOpen };
};
