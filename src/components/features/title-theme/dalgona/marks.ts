/**
 * What the visitor does to the candy, drawn onto it: the line the needle has
 * scored (paler, scratched, with crumbs) and the cracks. Each call draws only
 * the new part, onto the candy's own layer, so they stay.
 */

import { polylineHead, polylineLength, type Crack, type Pt } from "./shape";

type Ctx = CanvasRenderingContext2D;

/** Scores the outline at the given point indices (context centred on the candy, CSS px). */
export function drawScore(ctx: Ctx, R: number, outline: readonly Pt[], indices: readonly number[]): void {
  const n = outline.length;
  ctx.lineCap = "round";
  for (const i of indices) {
    const a = outline[(i - 1 + n) % n];
    const b = outline[i];
    const c = outline[(i + 1) % n];
    // The cut: dark and thin at the bottom of the groove.
    ctx.beginPath();
    ctx.moveTo(((a.x + b.x) / 2) * R, ((a.y + b.y) / 2) * R);
    ctx.lineTo(b.x * R, b.y * R);
    ctx.lineTo(((b.x + c.x) / 2) * R, ((b.y + c.y) / 2) * R);
    ctx.strokeStyle = "rgba(255, 241, 208, 0.95)";
    ctx.lineWidth = Math.max(2, R * 0.045);
    ctx.stroke();
    ctx.strokeStyle = "rgba(64, 28, 6, 0.95)";
    ctx.lineWidth = Math.max(0.9, R * 0.016);
    ctx.stroke();
    // Crumbs of sugar thrown up beside it (the same ones every time for an index).
    const h = Math.sin(i * 127.1) * 43758.5453;
    const f = h - Math.floor(h);
    if (f < 0.22) {
      const g = Math.sin(i * 311.7) * 24634.6345;
      const k = g - Math.floor(g);
      const nx = -(c.y - a.y);
      const ny = c.x - a.x;
      const l = Math.hypot(nx, ny) || 1;
      const side = k < 0.5 ? 1 : -1;
      const d = R * (0.03 + f * 0.3) * side;
      ctx.fillStyle = "rgba(255, 236, 196, 0.7)";
      const s = Math.max(0.9, R * (0.008 + k * 0.012));
      ctx.fillRect(b.x * R + (nx / l) * d, b.y * R + (ny / l) * d, s, s);
    }
  }
}

/** Draws a crack up to `share` (0..1) of each arm's length. */
export function drawCrack(ctx: Ctx, R: number, crack: Crack, share: number): void {
  ctx.lineJoin = "miter";
  ctx.lineCap = "butt";
  crack.arms.forEach((arm, k) => {
    // The branch starts once the main arms are a third of the way.
    const s = k < 2 ? share : Math.max(0, (share - 0.35) / 0.65);
    if (s <= 0) return;
    const pts = polylineHead(arm, polylineLength(arm) * s);
    const trace = (dx: number, dy: number) => {
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x * R + dx, p.y * R + dy) : ctx.moveTo(p.x * R + dx, p.y * R + dy)));
    };
    // A fracture in glass: a dark gap with a bright lip where the broken face catches the light.
    trace(0.9, 1);
    ctx.strokeStyle = "rgba(255, 240, 205, 0.7)";
    ctx.lineWidth = Math.max(0.9, R * 0.012);
    ctx.stroke();
    trace(0, 0);
    ctx.strokeStyle = "rgba(52, 22, 4, 0.92)";
    ctx.lineWidth = Math.max(1.1, R * (k < 2 ? 0.02 : 0.014));
    ctx.stroke();
  });
  // Where the needle went in: a small crushed pit.
  ctx.beginPath();
  ctx.arc(crack.origin.x * R, crack.origin.y * R, Math.max(1.4, R * 0.03), 0, Math.PI * 2);
  ctx.fillStyle = "rgba(60, 26, 6, 0.9)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(crack.origin.x * R, crack.origin.y * R, Math.max(2.2, R * 0.05), 0.3, Math.PI * 0.9);
  ctx.strokeStyle = "rgba(255, 240, 205, 0.7)";
  ctx.lineWidth = 1;
  ctx.stroke();
}
