// Writes the origami page's pixel frames, cursors and icons: the pixel theme's
// own (pixel-theme.css), re-coloured from the reef's palette to folded paper's
// (deep indigo, gold leaf and cream). Run with `node scripts/origami-frames.mjs`
// and paste the output into the generated block at the top of origami-theme.css.

import { readFileSync } from 'node:fs';

const COLOURS = {
  '%23050d14': '%230e1030', // ink
  '%23f0d8a0': '%23f0b22e', // sand -> gold paper
  '%238fe3dc': '%23f6ecd6', // foam -> cream paper
  '%232a1d08': '%232a1606', // text on gold
  '%231d4256': '%2333408a', // line
  '%23e6f1f2': '%23fbf4e4', // text
  '%231a3a4c': '%2326306a',
  '%2324506a': '%2333408a',
  '%232c6680': '%233e4ea6',
  '%23ffe6b0': '%23ffd774',
  '%23fff0cc': '%23ffe9a8',
  '%23d8b878': '%23d89418',
  '%23c9a96a': '%23b0700e',
  'rgba(4,11,18,0.96)': 'rgba(14,16,48,0.96)',
  'rgba(4,11,18,0.94)': 'rgba(14,16,48,0.94)',
  'rgba(18,48,64,0.95)': 'rgba(38,48,106,0.95)',
  'rgba(12,34,46,0.9)': 'rgba(30,36,84,0.9)',
  'rgba(8,20,30,0.94)': 'rgba(20,24,62,0.94)',
  'rgba(6,15,23,0.9)': 'rgba(22,26,58,0.88)',
};

const css = readFileSync(new URL('../styles/pixel-theme.css', import.meta.url), 'utf8');
const lines = css.split('\n').filter(l => /^ {2}--px-[a-z-]+: url\(/.test(l));
const out = lines.map(l => l.replace(/%23[0-9a-fA-F]{6}|rgba\([0-9,. ]+\)/g, c => COLOURS[c] ?? c));
console.log(out.join('\n'));
