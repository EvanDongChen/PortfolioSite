/** The canvas a curtain is drawn on, in CSS pixels, and the spot it closes from or opens at. */
export interface CurtainView { w: number; h: number; x: number; y: number }

/**
 * A page's own way in, for pageTransition to play. `make` hands back its two
 * halves for a canvas `density` pixels to a unit: `close` covers the screen
 * from one spot (and holds it, at p = 1) and `open` uncovers it at another,
 * each drawing one frame, `p` of the way through (0 to 1) and `t` seconds in.
 */
export interface Curtain {
  closeMs: number;
  openMs: number;
  make: (ctx: CanvasRenderingContext2D, density: number, from: CurtainView, middle: CurtainView) => {
    close: (p: number, t: number) => void;
    open: (p: number, t: number) => void;
  };
}
