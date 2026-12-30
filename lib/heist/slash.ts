import type { Curtain } from '../curtain';

/** The way into the heist. */
export const makeSlash: Curtain['make'] = (ctx, _density, from, middle) => ({
  close: p => { ctx.fillStyle = '#0a0a0a'; ctx.fillRect(from.w * (1 - p), 0, from.w * p, from.h); },
  open: p => { ctx.clearRect(0, 0, middle.w * p, middle.h); },
});
