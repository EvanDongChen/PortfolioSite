import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Page, preparePage, useTheme } from '../contexts/ThemeContext';
import './ThemeSwitch.css';

// The pages on the switch; the aquarium is archived, in the settings panel.
type SwitchPage = Exclude<Page, 'aquarium'>;

// Pixel icons for them ('X' drawn, 'O' cut out of it).
const ICONS: Record<SwitchPage, string[]> = {
  // A little reef fish.
  reef: ['.....XXX..', '...XXXXXX.', 'X.XXXXXX.X', 'XXXXXXXO.X', 'X.XXXXXXX.', '...XXXXX..', '.....XX...'],
  // A torii gate.
  shrine: ['X..........X', 'XXXXXXXXXXXX', '.XXXXXXXXXX.', '..X......X..', 'XXXXXXXXXXXX', '..X......X..', '..X......X..', '..X......X..', '.XX......XX.'],
  // A ringed planet.
  space: ['.......XX..', '..XXXX.X...', '.XXXXXX....', 'XXXOXXXX..X', 'XXXXXXXXXX.', '..XXXXXXX..', 'X.XXXXXX...', '.XXXXXXX...', '...XXXX....'],
  // A floating island, with a tree on top and its underside tapering away.
  sky: ['......XX....', '.....XXXX...', '......XX....', '......X.....', 'XXXXXXXXXXXX', '.XXXXXXXXXX.', '..XXXXXXXX..', '...XXOXXX...', '....XXXX....', '.....XX.....'],
  // A pot with steam rising off it.
  hotpot: ['..X...X...X.', '.X...X...X..', '..X...X...X.', '............', 'XXXXXXXXXXXX', '.XXXXXXXXXX.', '.XXXXXXXXXX.', '.XXXXXXXXXX.', '..XXXXXXXX..'],
  // An old television, aerials up.
  golden: ['...X....X...', '....X..X....', '.....XX.....', 'XXXXXXXXXXXX', 'XOOOOOOOXXXX', 'XOOOOOOOXOXX', 'XOOOOOOOXXXX', 'XOOOOOOOXOXX', 'XXXXXXXXXXXX', '..XX....XX..'],
  // A crescent moon, and the star beside it.
  moon: ['....XXXX....', '..XXXX......', '.XXXX.....X.', 'XXXX.....XXX', 'XXXX......X.', 'XXXX........', 'XXXX........', 'XXXXX......X', '.XXXXXX..XXX', '..XXXXXXXXX.', '....XXXXX...'],
  // A mask for the eyes.
  heist: ['XX........XX', 'XXXX....XXXX', 'XXXXXXXXXXXX', 'XXXXXXXXXXXX', 'XOOOXXXXOOOX', 'XXOOOXXOOOXX', '.XXXXXXXXXX.', '..XXXXXXXX..', '....X..X....'],
  // A lily pad with a frog's eyes peeping over it.
  pond: ['...XX..XX...', '...XX..XX...', '............', '...XXXX.....', '.XXXXXXXX...', 'XXXXXXXXX..X', 'XXXXXXXXXXXX', '.XXXXXXXXXX.', '...XXXXXX...'],
};
/** In rows of three, a kind to a row: the sprite worlds, the 3D ones, and the flat ones. */
const COLUMNS = 3;
const PAGES: { page: SwitchPage; label: string }[] = [
  { page: 'reef', label: 'Pixel reef' },
  { page: 'pond', label: 'Pixel pond' },
  { page: 'shrine', label: 'Shrine forest' },
  { page: 'space', label: 'Deep space' },
  { page: 'sky', label: 'Sky islands' },
  { page: 'hotpot', label: 'Hotpot' },
  { page: 'golden', label: 'Golden channel' },
  { page: 'moon', label: 'Full moon' },
  { page: 'heist', label: 'Phantom heist' },
];

const Icon: React.FC<{ page: SwitchPage }> = ({ page }) => {
  const rows = ICONS[page];
  return (
    <svg className="theme-switch-icon" viewBox={`0 0 ${rows[0].length} ${rows.length}`} fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, y) => [...row].map((ch, x) => (ch === 'X' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null)))}
    </svg>
  );
};

/** A picture of each page (public/images/themes), fetched when the picker's about to be wanted. */
const picture = (page: SwitchPage) => `${import.meta.env.BASE_URL}images/themes/${page}.webp`;
let fetched = false;
const fetchPictures = () => {
  if (fetched) return;
  fetched = true;
  PAGES.forEach(({ page }) => { new Image().src = picture(page); });
};

/** Starts a page coming, so there's less left to wait for once it's picked. If it can't yet, the switch itself tries again. */
const fetchPage = (page: SwitchPage) => { preparePage(page).catch(() => {}); };
/** How long to rest on a page's picture before it's fetched, so passing over one doesn't count. */
const REST_MS = 120;

/** Set once the picker's been opened, after which its button needs no introduction. */
const SEEN = 'theme-picker-seen';
const seen = () => { try { return localStorage.getItem(SEEN) !== null; } catch { return true; } };

const isTyping = (e: KeyboardEvent) => !!(e.target as Element | null)?.closest?.('input, textarea, select, [contenteditable="true"]');

/**
 * Switches between the pages: one button in the right-hand stack, a grid with
 * the page you're on lit, that opens a picker with a picture of each. T opens
 * and closes it, the arrow keys move about it, and picking a page sends the
 * transition out from its picture. On the archived aquarium none is lit, and
 * any of them leads back.
 */
const ThemeSwitch: React.FC = () => {
  const { page, setPage } = useTheme();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Page>(page);
  const [isNew, setIsNew] = useState(() => !seen());
  const box = useRef<HTMLDivElement>(null), toggle = useRef<HTMLButtonElement>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const timer = useRef(0), resting = useRef(0);
  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(resting.current); }, []);
  const rest = (on: SwitchPage | null) => {
    clearTimeout(resting.current);
    if (on && on !== page) resting.current = window.setTimeout(() => fetchPage(on), REST_MS);
  };

  const at = PAGES.findIndex(p => p.page === picked);
  const flip = useCallback(() => { fetchPictures(); setOpen(o => !o); }, []);
  const close = useCallback(() => { setOpen(false); toggle.current?.focus({ preventScroll: true }); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 't' || e.ctrlKey || e.metaKey || e.altKey || isTyping(e)) return;
      if (!document.documentElement.classList.contains('ui-hidden')) flip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flip]);

  // It closes on Escape or a press anywhere else, and starts from the page you're on.
  useEffect(() => {
    if (!open) return;
    setIsNew(false);
    try { localStorage.setItem(SEEN, '1'); } catch { /* It'll be introduced again next time. */ }
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    cards.current[Math.max(0, PAGES.findIndex(p => p.page === page))]?.focus({ preventScroll: true });
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open, page, close]);

  // Its name stands beside it on a first visit, until it's opened or the page is scrolled.
  useEffect(() => {
    if (!isNew) return;
    const scrolled = () => { if (window.scrollY > window.innerHeight * 0.4) setIsNew(false); };
    window.addEventListener('scroll', scrolled, { passive: true });
    return () => window.removeEventListener('scroll', scrolled);
  }, [isNew]);

  const pick = (to: SwitchPage, k: number) => {
    if (to === page) { close(); return; }
    if (picked !== page) return;
    setPicked(to);
    rest(null);
    fetchPage(to);
    // Let the choice be seen, then the page's transition goes out from its picture.
    const at = cards.current[k]?.querySelector('img')?.getBoundingClientRect();
    const origin = at ? { x: at.left + at.width / 2, y: at.top + at.height / 2 } : undefined;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    timer.current = window.setTimeout(() => setPage(to, origin), reduced ? 0 : 140);
  };

  const onKeyDown = (e: React.KeyboardEvent, k: number) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS }[e.key];
    if (!step) return;
    e.preventDefault();
    cards.current[k + step]?.focus();
  };

  const now = at >= 0 ? PAGES[at].label : null;
  return (
    // One slot above the tutorial button (aquarium) or the hide-UI button (every other page).
    <div ref={box} className={`theme-switch fixed right-8 bottom-[12.5rem] z-[55] ${open ? 'is-open' : ''} ${isNew ? 'is-new' : ''}`}>
      <button
        ref={toggle}
        type="button"
        className="hud-btn theme-switch-toggle h-12 w-12 rounded-full border shadow-lg flex items-center justify-center"
        aria-label={now ? `Themes (now ${now})` : 'Themes'}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-pressed={open}
        onClick={flip}
        onPointerEnter={fetchPictures}
        onFocus={fetchPictures}
      >
        <svg className="theme-switch-grid" viewBox="0 0 11 11" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
          {PAGES.map(({ page: p }, k) => <rect key={p} className={k === at ? 'is-on' : ''} x={(k % COLUMNS) * 4} y={Math.floor(k / COLUMNS) * 4} width="3" height="3" />)}
        </svg>
      </button>
      <span className="theme-switch-tag" aria-hidden="true">Themes</span>
      {open && (
        <div className="theme-picker" role="dialog" aria-label="Themes">
          <header>
            <h2>Themes</h2>
            <button type="button" className="theme-picker-close" onClick={close} aria-label="Close themes">
              <svg viewBox="0 0 7 7" aria-hidden="true">
                <path className="is-pixel" fill="currentColor" shapeRendering="crispEdges" d="M0 0h1v1h1v1h1v1h1v-1h1v-1h1v-1h1v1h-1v1h-1v1h-1v1h1v1h1v1h1v1h-1v-1h-1v-1h-1v-1h-1v1h-1v1h-1v1h-1v-1h1v-1h1v-1h1v-1h-1v-1h-1v-1h-1z" />
                <path className="is-line" fill="none" stroke="currentColor" strokeWidth="1.1" d="M.6.6l5.8 5.8M6.4.6L.6 6.4" />
              </svg>
            </button>
          </header>
          <div className="theme-picker-grid" role="radiogroup" aria-label="Themes">
            {PAGES.map(({ page: p, label }, k) => (
              <button
                key={p}
                ref={el => { cards.current[k] = el; }}
                type="button"
                role="radio"
                aria-checked={p === picked}
                aria-label={label}
                tabIndex={k === Math.max(0, at) ? 0 : -1}
                className={`theme-card is-${p} ${p === picked ? 'is-on' : ''}`}
                style={{ '--i': k } as React.CSSProperties}
                onClick={() => pick(p, k)}
                onPointerEnter={e => { if (e.pointerType === 'mouse') rest(p); }}
                onPointerLeave={() => rest(null)}
                onFocus={() => rest(p)}
                onKeyDown={e => onKeyDown(e, k)}
              >
                <span className="theme-card-picture"><img src={picture(p)} alt="" width="480" height="300" decoding="async" draggable={false} /></span>
                <span className="theme-card-name"><Icon page={p} />{label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(ThemeSwitch);
