// Visitor counting with GoatCounter (privacy-friendly: no cookies, no banner needed).
// The page view is counted when the script loads; everything else is an event,
// which shows up in the dashboard under its path (e.g. "world/pond").
//
// Set GOATCOUNTER_CODE to the site code you picked at goatcounter.com
// (the "evanchen" in evanchen.goatcounter.com). Leave it empty to turn counting off.
const GOATCOUNTER_CODE = 'evandongchen';

type GoatCounter = {
  count?: (vars: { path: string; title?: string; event?: boolean }) => void;
  no_onload?: boolean;
};

declare global {
  interface Window { goatcounter?: GoatCounter }
}

const enabled = () =>
  GOATCOUNTER_CODE !== '' && !import.meta.env.DEV && typeof window !== 'undefined';

// Events sent before the script arrives wait here.
const queue: { path: string; title?: string }[] = [];

const send = (path: string, title?: string) => {
  const count = window.goatcounter?.count;
  if (count) count({ path, title: title ?? path, event: true });
  else queue.push({ path, title });
};

/** Count something the visitor did. Safe to call anywhere; does nothing when counting is off. */
export const track = (path: string, title?: string) => {
  if (!enabled()) return;
  try { send(path, title); } catch { /* counting must never break the page */ }
};

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

/** Load the counter and start watching for outbound links and the Konami code. Call once. */
export const initAnalytics = () => {
  if (!enabled()) return;

  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://gc.zgo.at/count.js';
  script.dataset.goatcounter = `https://${GOATCOUNTER_CODE}.goatcounter.com/count`;
  script.onload = () => { for (const e of queue.splice(0)) send(e.path, e.title); };
  document.head.appendChild(script);

  // Links off the site: LinkedIn, GitHub, email, project demos.
  document.addEventListener('click', (e) => {
    const link = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!link) return;
    const href = link.getAttribute('href') ?? '';
    if (href.startsWith('mailto:')) { track('outbound/email', 'Email link'); return; }
    try {
      const url = new URL(href, location.href);
      if (url.host && url.host !== location.host) track(`outbound/${url.host}${url.pathname}`.replace(/\/$/, ''), `Link: ${url.host}`);
    } catch { /* not a URL */ }
  }, { capture: true });

  // Who finds the hidden debug panels.
  let progress = 0;
  window.addEventListener('keydown', (e) => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    progress = key === KONAMI[progress] ? progress + 1 : key === KONAMI[0] ? 1 : 0;
    if (progress === KONAMI.length) { progress = 0; track('secret/konami', 'Found the Konami code'); }
  });
};
