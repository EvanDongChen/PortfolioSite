import { Note, drawRansom } from './letters';

/** Cuts out the heist's lettering off the main thread, with its own copies of the page's fonts (styles/heist-theme.css). */
const faces = [['Heist Slab', 'alfa-slab-one', '400'], ['Heist Tall', 'anton', '400'], ['Heist Black', 'inter-tight-900', '900']];
const fonts = Promise.all(faces.map(async ([name, file, weight]) => {
  (self as unknown as { fonts: FontFaceSet }).fonts.add(await new FontFace(name, `url(/fonts/${file}.woff2)`, { weight }).load());
}));

self.onmessage = async ({ data: { id, note } }: MessageEvent<{ id: number; note: Note }>) => {
  const answer = (picture?: ImageBitmap) => (self as unknown as Worker).postMessage({ id, picture }, picture ? [picture] : []);
  try {
    await fonts;
    const canvas = new OffscreenCanvas(1, 1);
    drawRansom(canvas, note);
    answer(canvas.transferToImageBitmap());
  } catch {
    answer();
  }
};
