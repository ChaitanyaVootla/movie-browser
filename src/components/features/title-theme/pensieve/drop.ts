/** One drop of a memory: ink with a silver skin. Painted once, moved and stretched by CSS. Canvas is 2r x 5r. */
export function paintDrop(ctx: CanvasRenderingContext2D, r: number): void {
  const [cx, cy] = [r, r * 3.7];
  const body = new Path2D();
  body.moveTo(cx, 0);
  body.bezierCurveTo(cx + r * 0.1, r * 1.7, cx + r * 0.78, cy - r * 1.05, cx + r * 0.78, cy);
  body.arc(cx, cy, r * 0.78, 0, Math.PI);
  body.bezierCurveTo(cx - r * 0.78, cy - r * 1.05, cx - r * 0.1, r * 1.7, cx, 0);
  const fill = ctx.createLinearGradient(cx - r, 0, cx + r, 0);
  fill.addColorStop(0, "rgb(150 184 178)");
  fill.addColorStop(0.22, "rgb(34 50 46)");
  fill.addColorStop(0.6, "rgb(8 14 13)");
  fill.addColorStop(0.9, "rgb(46 66 62)");
  fill.addColorStop(1, "rgb(120 152 146)");
  ctx.fillStyle = fill;
  ctx.fill(body);
  const glint = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.25, 0, cx - r * 0.3, cy - r * 0.25, r * 0.34);
  glint.addColorStop(0, "rgb(226 242 236 / 0.9)");
  glint.addColorStop(1, "rgb(226 242 236 / 0)");
  ctx.fillStyle = glint;
  ctx.fill(body);
}
