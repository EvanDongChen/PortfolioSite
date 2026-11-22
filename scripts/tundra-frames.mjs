// Writes the aurora tundra page's pixel frames, cursors and icons: the pixel
// theme's own (pixel-theme.css), re-coloured from the reef's palette to the
// winter night's (night ink, aurora green and frost). Run with
// `node scripts/tundra-frames.mjs` and paste the output into the generated
// block at the top of tundra-theme.css.

import { readFileSync } from 'node:fs';

const COLOURS = {
  '%23050d14': '%23080c22', // ink
  '%23f0d8a0': '%2356d494', // sand -> aurora green
  '%238fe3dc': '%23d4def8', // foam -> frost
  '%232a1d08': '%2306221a', // text on green
  '%231d4256': '%23283a68', // line
  '%23e6f1f2': '%23eef2ff', // text
  '%231a3a4c': '%2320305c',
  '%2324506a': '%23283a68',
  '%232c6680': '%233a4a86',
  '%23ffe6b0': '%239cf2c2',
  '%23fff0cc': '%23c8f8dc',
  '%23d8b878': '%232aa874',
  '%23c9a96a': '%231a7e60',
  'rgba(4,11,18,0.96)': 'rgba(8,12,34,0.96)',
  'rgba(4,11,18,0.94)': 'rgba(8,12,34,0.94)',
  'rgba(18,48,64,0.95)': 'rgba(32,48,92,0.95)',
  'rgba(12,34,46,0.9)': 'rgba(24,36,76,0.9)',
  'rgba(8,20,30,0.94)': 'rgba(14,20,50,0.94)',
  'rgba(6,15,23,0.9)': 'rgba(12,17,44,0.88)',
};

const css = readFileSync(new URL('../styles/pixel-theme.css', import.meta.url), 'utf8');
const lines = css.split('\n').filter(l => /^ {2}--px-[a-z-]+: url\(/.test(l));
const out = lines.map(l => l.replace(/%23[0-9a-fA-F]{6}|rgba\([0-9,. ]+\)/g, c => COLOURS[c] ?? c));
console.log(out.join('\n'));
