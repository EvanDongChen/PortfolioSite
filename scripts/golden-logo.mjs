// Draws the golden channel's logo (Evan's name, title-screen style) to public/images/golden-logo.webp.
// It never changes, and its thick rounded rims take the browser a tenth of a second to draw, so it's
// shipped as a picture. Needs Chrome and Node 22+. Run from the repo root: node scripts/golden-logo.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'public/images/golden-logo.webp';
const font = readFileSync('public/fonts/abril-fatface.woff2').toString('base64');

/** Runs in the page. The sheet is 860 x 560, with 44 to spare all round for the rims (LOGO in GoldenHero.tsx). */
const draw = async font => {
  const face = new FontFace('Logo', `url(data:font/woff2;base64,${font})`);
  document.fonts.add(await face.load());
  const W = 860, H = 560, BLEED = 44, SCALE = 2;
  const canvas = document.createElement('canvas');
  canvas.width = (W + BLEED * 2) * SCALE;
  canvas.height = (H + BLEED * 2) * SCALE;
  const ctx = canvas.getContext('2d');
  const words = [['Evan', 58, 246, 236, -0.012], ['Chen', 196, 424, 236, -0.012], ['Computer Science Student', 150, 494, 49, 0.005], ['& DEVELOPER', 262, 548, 58, 0.005]];
  const print = (colour, rim, dx, dy) => {
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.translate(BLEED + dx + W / 2, BLEED + dy + H / 2);
    ctx.rotate((-9 * Math.PI) / 180);
    ctx.translate(-W / 2, -H / 2);
    ctx.lineJoin = 'round';
    ctx.lineWidth = rim;
    ctx.fillStyle = ctx.strokeStyle = colour;
    for (const [text, x, y, size, tracking] of words) {
      ctx.font = `${size}px Logo`;
      ctx.letterSpacing = `${size * tracking}px`;
      if (rim) ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
    }
  };
  // Rims first, each following the letters' depth all the way down.
  for (const [colour, rim] of [['#0d0b0a', 56], ['#ffb800', 44], ['#0d0b0a', 19]]) for (let i = 0; i <= 10; i++) print(colour, rim, -i * 1.1, i * 1.7);
  print('#fff', 0, 0, 0);
  return canvas.toDataURL('image/webp', 0.7);
};

const port = 9300 + Math.floor(Math.random() * 600);
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'logo-'))}`, 'about:blank']);
let target;
for (let i = 0; i < 40 && !target; i++) {
  try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch {}
  if (!target) await new Promise(r => setTimeout(r, 250));
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => { ws.onopen = r; });
const reply = await new Promise(r => {
  ws.onmessage = e => r(JSON.parse(e.data));
  ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: `(${draw})(${JSON.stringify(font)})`, awaitPromise: true, returnByValue: true } }));
});
ws.close();
chrome.kill();
const data = reply.result?.result?.value;
if (!data) throw new Error(JSON.stringify(reply));
const file = Buffer.from(data.split(',')[1], 'base64');
writeFileSync(OUT, file);
console.log(`${OUT}: ${(file.length / 1024).toFixed(0)} KB`);
process.exit(0);
