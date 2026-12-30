import type { Curtain } from '../curtain';

/** The way into the full moon. */
export const makeTide: Curtain['make'] = (ctx, _density, from, middle) => ({
  close: p => { ctx.fillStyle = '#0a2ae0'; ctx.fillRect(from.w * (1 - p), 0, from.w * p, from.h); },
  open: p => { ctx.clearRect(0, 0, middle.w * p, middle.h); },
});
