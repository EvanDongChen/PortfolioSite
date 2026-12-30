import { Note, drawRansom } from './letters';

/**
 * Has a worker draw the ransom notes. A line of them takes a frame or two to cut
 * out, and one's wanted just as a card's being thrown. Where there's no worker
 * to be had, or it can't get at the fonts, they're drawn here instead.
 */
let worker: Worker | null | undefined;
let count = 0;
const due = new Map<number, { note: Note; show: (picture: ImageBitmap) => void }>();
const newest = new WeakMap<HTMLCanvasElement, number>();

const drawHere = (id: number) => {
  const job = due.get(id);
  due.delete(id);
  if (!job) return;
  const canvas = document.createElement('canvas');
  drawRansom(canvas, job.note);
  createImageBitmap(canvas).then(job.show, () => undefined);
};

const hire = () => {
  if (!('OffscreenCanvas' in window)) return null;
  try {
    const hired = new Worker(new URL('./lettersWorker.ts', import.meta.url), { type: 'module' });
    hired.onmessage = ({ data: { id, picture } }: MessageEvent<{ id: number; picture?: ImageBitmap }>) => {
      if (!picture) { drawHere(id); return; }
      due.get(id)?.show(picture);
      due.delete(id);
    };
    hired.onerror = () => { worker = null; [...due.keys()].forEach(drawHere); };
    return hired;
  } catch {
    return null;
  }
};

/** Puts `note` on `canvas` as soon as it's drawn, unless something newer's been asked for since. */
export const letter = (canvas: HTMLCanvasElement, note: Note) => {
  const id = ++count;
  newest.set(canvas, id);
  due.set(id, {
    note,
    show: picture => {
      if (newest.get(canvas) !== id) { picture.close(); return; }
      canvas.width = picture.width;
      canvas.height = picture.height;
      canvas.getContext('bitmaprenderer')?.transferFromImageBitmap(picture);
    },
  });
  if (worker === undefined) worker = hire();
  if (worker) worker.postMessage({ id, note }); else drawHere(id);
};
