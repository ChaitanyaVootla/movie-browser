/**
 * One frame of the diary: the book (cached), the ink sinking into its pages
 * (each group a soft, blurred, multiplied copy over a wider, paler damp one),
 * the stain's wet sheen, the ribbon, and the page corners lifting in a draught.
 * Called only while something moves; at rest the canvas keeps its last frame.
 */

import { inkLook, type Corner, type InkTiming } from "./ink";
import type { BookGeometry } from "./layout";
import { drawRibbon, pageCorners, pagesPath } from "./paper";

export const INK_RGB: readonly [number, number, number] = [8, 30, 22];
export const INK = `rgb(${INK_RGB.join(" ")})`;

export interface DrawGroup {
  /** The ink, device px: full-size (same transform as the book) or a field placed at `place`. */
  canvas: HTMLCanvasElement;
  /** Book-local box for a field canvas; null when the canvas is full-size. */
  place: { x: number; y: number; w: number; h: number } | null;
  timing: InkTiming;
  writing: boolean;
  /** A stain's wet sheen: centre (book-local), radius and strength 0..1. */
  sheen: { x: number; y: number; r: number; k: number } | null;
}

export interface Frame {
  ctx: CanvasRenderingContext2D;
  base: HTMLCanvasElement;
  scratch: HTMLCanvasElement;
  book: DOMMatrix;
  g: BookGeometry;
  groups: readonly DrawGroup[];
  corners: readonly Corner[];
  now: number;
  /** ctx.filter works (else soft edges come from alpha alone). */
  filters: boolean;
  /** CSS px to device px. */
  dpr: number;
  /** Fixed looks for the reduced-motion still. */
  still?: { alpha: number; blur: number; damp: number };
}

function blur(ctx: CanvasRenderingContext2D, px: number, filters: boolean): void {
  if (filters) ctx.filter = px > 0.05 ? `blur(${px.toFixed(2)}px)` : "none";
}

function drawGroupCanvas(ctx: CanvasRenderingContext2D, grp: DrawGroup, book: DOMMatrix): void {
  if (grp.place) {
    ctx.setTransform(book);
    ctx.drawImage(grp.canvas, grp.place.x, grp.place.y, grp.place.w, grp.place.h);
  } else {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(grp.canvas, 0, 0);
  }
}

/** Returns false when every group is gone (the caller may drop them). */
export function drawFrame(f: Frame): boolean {
  const { ctx, base, book, g, filters, dpr } = f;
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.filter = "none";
  ctx.clearRect(0, 0, cw, ch);
  ctx.drawImage(base, 0, 0);

  let live = false;
  if (f.groups.length) {
    ctx.save();
    ctx.setTransform(book);
    ctx.clip(pagesPath(g));
    ctx.globalCompositeOperation = "multiply";
    for (const grp of f.groups) {
      const look = f.still ? { ...f.still, dampBlur: 3, done: false } : inkLook(f.now, grp.timing, grp.writing);
      if (!look.done) live = true;
      if (look.damp > 0.004) {
        blur(ctx, look.dampBlur * dpr, filters);
        ctx.globalAlpha = look.damp;
        drawGroupCanvas(ctx, grp, book);
      }
      if (look.alpha > 0.004) {
        blur(ctx, look.blur * dpr, filters);
        ctx.globalAlpha = filters ? look.alpha : look.alpha * 0.85;
        drawGroupCanvas(ctx, grp, book);
      }
    }
    ctx.filter = "none";
    ctx.globalCompositeOperation = "source-over";
    // The wet sheen of a fresh stain: a soft pale glint that dulls as it soaks.
    for (const grp of f.groups) {
      const s = grp.sheen;
      if (!s || s.k <= 0.01) continue;
      ctx.setTransform(book);
      const x = s.x - s.r * 0.25;
      const y = s.y - s.r * 0.3;
      const rg = ctx.createRadialGradient(x, y, 0, x, y, s.r * 0.55);
      rg.addColorStop(0, `rgb(220 240 225 / ${0.4 * s.k})`);
      rg.addColorStop(1, "rgb(220 240 225 / 0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = rg;
      ctx.fillRect(x - s.r, y - s.r, s.r * 2, s.r * 2);
    }
    ctx.restore();
  }

  drawFlaps(f);
  ctx.setTransform(book);
  ctx.globalAlpha = 1;
  const sway = f.corners.reduce((m, c) => Math.max(m, c.lift), 0);
  drawRibbon(ctx, g, sway);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return live;
}

/** Lifted page corners: the corner folds up about a diagonal, foreshortened, lit, with its shadow under it. */
function drawFlaps(f: Frame): void {
  const { ctx, base, scratch, book, g, filters, dpr } = f;
  const lifted = f.corners.some((c) => c.lift > 0.01);
  if (!lifted) return;
  const sctx = scratch.getContext("2d");
  if (!sctx) return;
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.clearRect(0, 0, scratch.width, scratch.height);
  sctx.drawImage(ctx.canvas, 0, 0);
  const inv = book.inverse();
  pageCorners(g).forEach((c, i) => {
    const lift = f.corners[i]?.lift ?? 0;
    if (lift <= 0.01) return;
    const size = g.pw * (0.14 + 0.22 * lift);
    const f1x = c.x + c.ex[0] * size;
    const f1y = c.y + c.ex[1] * size;
    const f2x = c.x + c.ey[0] * size;
    const f2y = c.y + c.ey[1] * size;
    const tri = new Path2D();
    tri.moveTo(c.x, c.y);
    tri.lineTo(f1x, f1y);
    tri.lineTo(f2x, f2y);
    tri.closePath();
    // Unit normal of the fold, toward the corner.
    let nx = -(c.ex[0] + c.ey[0]);
    let ny = -(c.ex[1] + c.ey[1]);
    const nl = Math.hypot(nx, ny) || 1;
    nx /= nl;
    ny /= nl;
    const k = 1 - Math.cos(lift * 1.4);
    const d = nx * f1x + ny * f1y;
    const fold = new DOMMatrix([1 - k * nx * nx, -k * nx * ny, -k * nx * ny, 1 - k * ny * ny, k * d * nx, k * d * ny]);
    ctx.save();
    // The page under the lifted corner: clean paper.
    ctx.setTransform(book);
    ctx.clip(tri);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(base, 0, 0);
    ctx.restore();
    // Its shadow, cast down and right.
    ctx.save();
    ctx.setTransform(book.multiply(new DOMMatrix().translate(0.8 + 2.4 * lift, 1.2 + 3.4 * lift)).multiply(fold));
    if (filters) ctx.filter = `blur(${(1.2 * dpr).toFixed(2)}px)`;
    ctx.fillStyle = `rgb(24 16 6 / ${Math.min(0.5, 0.6 * lift).toFixed(3)})`;
    ctx.fill(tri);
    ctx.restore();
    // The flap itself, carrying whatever was on that corner.
    ctx.save();
    ctx.setTransform(book.multiply(fold));
    ctx.clip(tri);
    ctx.setTransform(book.multiply(fold).multiply(inv));
    ctx.drawImage(scratch, 0, 0);
    ctx.setTransform(book.multiply(fold));
    const lg = ctx.createLinearGradient((f1x + f2x) / 2, (f1y + f2y) / 2, c.x, c.y);
    lg.addColorStop(0, "rgb(40 28 12 / 0.16)");
    lg.addColorStop(0.35, "rgb(255 248 228 / 0)");
    lg.addColorStop(1, `rgb(255 248 228 / ${(0.3 * lift).toFixed(3)})`);
    ctx.fillStyle = lg;
    ctx.fill(tri);
    ctx.restore();
  });
}
