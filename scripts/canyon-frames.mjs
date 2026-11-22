// Writes the phoenix canyon page's pixel frames, cursors and icons: the pixel
// theme's own (pixel-theme.css), re-coloured from the reef's palette to the
// dusk's (violet ink, flame orange and gold). Run with
// `node scripts/canyon-frames.mjs` and paste the output into the generated
// block at the top of canyon-theme.css.

import { readFileSync } from 'node:fs';

const COLOURS = {
  '%23050d14': '%231e1240', // ink
  '%23f0d8a0': '%23ff9a28', // sand -> flame
  '%238fe3dc': '%23ffd860', // foam -> gold
  '%232a1d08': '%232a0e06', // text on flame
  '%231d4256': '%2362286e', // line
  '%23e6f1f2': '%23fff2e4', // text
  '%231a3a4c': '%234a2066',
  '%2324506a': '%2362286e',
  '%232c6680': '%237e3072',
  '%23ffe6b0': '%23ffc874',
  '%23fff0cc': '%23ffe09a',
  '%23d8b878': '%23e06a18',
  '%23c9a96a': '%23b04a0e',
  'rgba(4,11,18,0.96)': 'rgba(30,18,64,0.96)',
  'rgba(4,11,18,0.94)': 'rgba(30,18,64,0.94)',
  'rgba(18,48,64,0.95)': 'rgba(74,32,102,0.95)',
  'rgba(12,34,46,0.9)': 'rgba(62,26,90,0.9)',
  'rgba(8,20,30,0.94)': 'rgba(40,22,78,0.94)',
  'rgba(6,15,23,0.9)': 'rgba(36,20,72,0.88)',
};

const css = readFileSync(new URL('../styles/pixel-theme.css', import.meta.url), 'utf8');
const lines = css.split('\n').filter(l => /^ {2}--px-[a-z-]+: url\(/.test(l));
const out = lines.map(l => l.replace(/%23[0-9a-fA-F]{6}|rgba\([0-9,. ]+\)/g, c => COLOURS[c] ?? c));
console.log(out.join('\n'));
