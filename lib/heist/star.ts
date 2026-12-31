/** The heist's star, traced round (x, y), `r` to its points and fatter or thinner by its `waist`. */
export const starPath = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number, waist = 0.48) => {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = turn - Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * waist : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
};
