/**
 * The briefcase, drawn once into a few small canvases that share one frame (our
 * own drawing: a black pebbled-leather attaché seen from the front and a little
 * above, brass combination locks, a handle lying flat, scuffed corners), plus
 * the light: the glow in the gap, the gold on the edges, the line along the
 * seam and the wash that spills out. What is inside is never drawn. Nothing
 * here runs per frame: the runner moves and fades the canvases.
 */

import { sizeCanvas } from "../kit/canvas";
import { createRng, type Rng } from "../kit/rng";
import { CASE } from "./layout";

export interface Frame {
  /** CSS size of every case canvas. */
  w: number;
  h: number;
  /** Where the middle of the case's bottom front edge is inside it. */
  ox: number;
  oy: number;
}

export function caseFrame(W: number): Frame {
  const w = Math.ceil(W * 1.24);
  const h = Math.ceil(W * 0.8);
  return { w, h, ox: w / 2, oy: h - Math.round(W * 0.14) };
}

type Ctx = CanvasRenderingContext2D;

function open(canvas: HTMLCanvasElement, W: number, dpr: number): { ctx: Ctx; f: Frame } | null {
  const f = caseFrame(W);
  const sized = sizeCanvas(canvas, f.w, f.h, dpr);
  if (!sized) return null;
  sized.ctx.translate(f.ox, f.oy);
  canvas.style.visibility = "visible";
  return { ctx: sized.ctx, f };
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, rt: number, rb: number): void {
  ctx.beginPath();
  ctx.moveTo(x + rt, y);
  ctx.arcTo(x + w, y, x + w, y + h, rt);
  ctx.arcTo(x + w, y + h, x, y + h, rb);
  ctx.arcTo(x, y + h, x, y, rb);
  ctx.arcTo(x, y, x + w, y, rt);
  ctx.closePath();
}

/** Pebbled leather: fine grain, lighter and darker, inside the current clip. */
function grain(ctx: Ctx, rng: Rng, x: number, y: number, w: number, h: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = 0.03 + rng() * 0.07;
    ctx.fillStyle = rng() < 0.55 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 2})`;
    ctx.fillRect(x + rng() * w, y + rng() * h, 0.7 + rng() * 0.9, 0.7 + rng() * 0.9);
  }
}

/** Wear: the grey of leather rubbed through, in short strokes round a point. */
function scuff(ctx: Ctx, rng: Rng, x: number, y: number, r: number, n: number): void {
  ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * r;
    const len = 1 + rng() * r * 0.5;
    const dir = rng() * Math.PI;
    ctx.strokeStyle = `rgba(168, 160, 150, ${0.12 + rng() * 0.3})`;
    ctx.lineWidth = 0.5 + rng() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    ctx.lineTo(x + Math.cos(a) * d + Math.cos(dir) * len, y + Math.sin(a) * d + Math.sin(dir) * len * 0.4);
    ctx.stroke();
  }
}

function brass(ctx: Ctx, x0: number, y0: number, x1: number, y1: number): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, "#6f531c");
  g.addColorStop(0.3, "#d9b95f");
  g.addColorStop(0.5, "#f3e3a0");
  g.addColorStop(0.7, "#b08a36");
  g.addColorStop(1, "#5c4315");
  return g;
}

const LOCK_X = 0.3; // the locks' centres, case widths from the middle

/** The base: the lower front with the locks and the handle, standing on its shadow. */
export function paintBase(canvas: HTMLCanvasElement, W: number, dpr: number): Frame | null {
  const o = open(canvas, W, dpr);
  if (!o) return null;
  const { ctx } = o;
  const rng = createRng(680);
  const B = CASE.base * W;
  // Contact shadow.
  ctx.save();
  ctx.scale(1, 0.1);
  const sh = ctx.createRadialGradient(0, W * 0.1, 0, 0, W * 0.1, W * 0.62);
  sh.addColorStop(0, "rgba(0,0,0,0.72)");
  sh.addColorStop(0.6, "rgba(0,0,0,0.34)");
  sh.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sh;
  ctx.fillRect(-W, -W, W * 2, W * 2.4);
  ctx.restore();

  roundRect(ctx, -W / 2, -B, W, B, 0, W * 0.022);
  const body = ctx.createLinearGradient(0, -B, 0, 0);
  body.addColorStop(0, "#232228");
  body.addColorStop(0.2, "#19181d");
  body.addColorStop(1, "#0c0b0e");
  ctx.fillStyle = body;
  ctx.fill();
  ctx.save();
  roundRect(ctx, -W / 2, -B, W, B, 0, W * 0.022);
  ctx.clip();
  grain(ctx, rng, -W / 2, -B, W, B, Math.round(W * 4));
  // The room's light comes from the right (the lit doorway in the picture).
  const side = ctx.createLinearGradient(-W / 2, 0, W / 2, 0);
  side.addColorStop(0, "rgba(0,0,0,0.42)");
  side.addColorStop(0.5, "rgba(0,0,0,0)");
  side.addColorStop(1, "rgba(255, 190, 110, 0.1)");
  ctx.fillStyle = side;
  ctx.fillRect(-W / 2, -B, W, B);
  // Stitching along the bottom, and the corners rubbed grey.
  ctx.setLineDash([Math.max(1.5, W * 0.012), Math.max(1.5, W * 0.01)]);
  ctx.strokeStyle = "rgba(200, 190, 170, 0.3)";
  ctx.lineWidth = Math.max(0.6, W * 0.004);
  ctx.beginPath();
  ctx.moveTo(-W / 2 + W * 0.02, -W * 0.014);
  ctx.lineTo(W / 2 - W * 0.02, -W * 0.014);
  ctx.stroke();
  ctx.setLineDash([]);
  scuff(ctx, rng, -W / 2 + W * 0.02, -W * 0.012, W * 0.045, 22);
  scuff(ctx, rng, W / 2 - W * 0.02, -W * 0.012, W * 0.045, 26);
  scuff(ctx, rng, -W * 0.08, -W * 0.02, W * 0.05, 8);
  ctx.restore();
  // The lip under the seam.
  ctx.fillStyle = "rgba(255,255,255,0.13)";
  ctx.fillRect(-W / 2 + 1, -B, W - 2, Math.max(0.8, W * 0.005));

  // The locks: worn brass, three small wheels each, a slide.
  for (const s of [-1, 1]) {
    const lw = W * 0.115;
    const lh = W * 0.066;
    const lx = s * LOCK_X * W - lw / 2;
    const ly = -B + W * 0.012;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    roundRect(ctx, lx + 1, ly + 1.2, lw, lh, W * 0.006, W * 0.006);
    ctx.fill();
    ctx.fillStyle = brass(ctx, lx, ly, lx + lw, ly + lh);
    roundRect(ctx, lx, ly, lw, lh, W * 0.006, W * 0.006);
    ctx.fill();
    // wheels
    for (let i = 0; i < 3; i++) {
      const wx = lx + lw * (0.14 + i * 0.17);
      ctx.fillStyle = "#17130a";
      ctx.fillRect(wx, ly + lh * 0.3, lw * 0.12, lh * 0.5);
      ctx.fillStyle = "rgba(236, 220, 170, 0.75)";
      ctx.fillRect(wx + lw * 0.03, ly + lh * 0.48, lw * 0.06, Math.max(0.6, lh * 0.08));
    }
    // slide button
    ctx.fillStyle = brass(ctx, lx + lw * 0.68, ly, lx + lw * 0.94, ly + lh);
    roundRect(ctx, lx + lw * 0.68, ly + lh * 0.24, lw * 0.24, lh * 0.56, W * 0.004, W * 0.004);
    ctx.fill();
    ctx.strokeStyle = "rgba(60, 40, 8, 0.7)";
    ctx.lineWidth = Math.max(0.5, W * 0.003);
    ctx.stroke();
    // tarnish
    ctx.fillStyle = "rgba(60, 44, 14, 0.28)";
    for (let i = 0; i < 6; i++) ctx.fillRect(lx + rng() * lw, ly + rng() * lh, 1 + rng() * 2, 0.8);
  }

  // The handle, lying down over the front: two brass posts, a leather grip.
  const hx = W * 0.17;
  const hy = -B + W * 0.03;
  for (const s of [-1, 1]) {
    ctx.fillStyle = brass(ctx, s * hx - W * 0.018, hy - W * 0.014, s * hx + W * 0.018, hy + W * 0.014);
    roundRect(ctx, s * hx - W * 0.018, hy - W * 0.014, W * 0.036, W * 0.028, W * 0.005, W * 0.005);
    ctx.fill();
  }
  const grip = () => {
    ctx.beginPath();
    ctx.moveTo(-hx, hy + W * 0.01);
    ctx.bezierCurveTo(-hx * 0.98, hy + W * 0.1, hx * 0.98, hy + W * 0.1, hx, hy + W * 0.01);
  };
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.lineWidth = W * 0.044;
  ctx.save();
  ctx.translate(0.8, 1.6);
  grip();
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "#1b1a1f";
  ctx.lineWidth = W * 0.036;
  grip();
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.2)";
  ctx.lineWidth = Math.max(0.7, W * 0.006);
  ctx.save();
  ctx.translate(0, -W * 0.008);
  grip();
  ctx.stroke();
  ctx.restore();
  ctx.setLineDash([Math.max(1.2, W * 0.008), Math.max(1.2, W * 0.008)]);
  ctx.strokeStyle = "rgba(200, 190, 170, 0.32)";
  ctx.lineWidth = Math.max(0.5, W * 0.003);
  grip();
  ctx.stroke();
  ctx.setLineDash([]);
  return o.f;
}

/** The lid's front rim (it rises with the lid): leather, the two hasps that meet the locks. */
export function paintRim(canvas: HTMLCanvasElement, W: number, dpr: number): Frame | null {
  const o = open(canvas, W, dpr);
  if (!o) return null;
  const { ctx } = o;
  const rng = createRng(1994);
  const B = CASE.base * W;
  const R = CASE.rim * W;
  roundRect(ctx, -W / 2, -B - R, W, R, W * 0.012, 0);
  const g = ctx.createLinearGradient(0, -B - R, 0, -B);
  g.addColorStop(0, "#2c2b32");
  g.addColorStop(0.25, "#1b1a1f");
  g.addColorStop(1, "#111014");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  roundRect(ctx, -W / 2, -B - R, W, R, W * 0.012, 0);
  ctx.clip();
  grain(ctx, rng, -W / 2, -B - R, W, R, Math.round(W * 2.4));
  const side = ctx.createLinearGradient(-W / 2, 0, W / 2, 0);
  side.addColorStop(0, "rgba(0,0,0,0.42)");
  side.addColorStop(0.5, "rgba(0,0,0,0)");
  side.addColorStop(1, "rgba(255, 190, 110, 0.1)");
  ctx.fillStyle = side;
  ctx.fillRect(-W / 2, -B - R, W, R);
  scuff(ctx, rng, -W / 2 + W * 0.02, -B - R + W * 0.012, W * 0.04, 18);
  scuff(ctx, rng, W / 2 - W * 0.02, -B - R + W * 0.012, W * 0.04, 20);
  ctx.restore();
  // The edge where the top turns down: it catches the light.
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.fillRect(-W / 2 + W * 0.012, -B - R, W - W * 0.024, Math.max(0.8, W * 0.006));
  // Hasps.
  for (const s of [-1, 1]) {
    const hw = W * 0.05;
    const x = s * LOCK_X * W - hw / 2 - W * 0.018;
    ctx.fillStyle = brass(ctx, x, 0, x + hw, 0);
    roundRect(ctx, x, -B - R * 0.62, hw, R * 0.62 + W * 0.004, W * 0.005, W * 0.003);
    ctx.fill();
    ctx.fillStyle = "rgba(40, 28, 6, 0.6)";
    ctx.beginPath();
    ctx.arc(x + hw / 2, -B - R * 0.36, Math.max(0.8, W * 0.006), 0, Math.PI * 2);
    ctx.fill();
  }
  return o.f;
}

/** The lid's top as we see it from above the front edge. The runner squeezes it as the lid tilts up. */
export function paintTop(canvas: HTMLCanvasElement, W: number, dpr: number): Frame | null {
  const o = open(canvas, W, dpr);
  if (!o) return null;
  const { ctx } = o;
  const rng = createRng(94);
  const y1 = -(CASE.base + CASE.rim) * W;
  const y0 = y1 - CASE.top * W;
  const ins = CASE.inset * W;
  const shape = () => {
    const r = W * 0.02;
    ctx.beginPath();
    ctx.moveTo(-W / 2 + ins + r, y0);
    ctx.arcTo(W / 2 - ins, y0, W / 2, y1, r);
    ctx.arcTo(W / 2, y1, -W / 2, y1, r * 0.6);
    ctx.arcTo(-W / 2, y1, -W / 2 + ins, y0, r * 0.6);
    ctx.arcTo(-W / 2 + ins, y0, W / 2 - ins, y0, r);
    ctx.closePath();
  };
  shape();
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, "#34333b");
  g.addColorStop(0.5, "#25242b");
  g.addColorStop(1, "#1a191e");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  shape();
  ctx.clip();
  grain(ctx, rng, -W / 2, y0, W, y1 - y0, Math.round(W * 5));
  // A soft sheen from the doorway, and the top's own shading.
  const sheen = ctx.createLinearGradient(-W * 0.5, y0, W * 0.5, y1);
  sheen.addColorStop(0, "rgba(0,0,0,0.3)");
  sheen.addColorStop(0.55, "rgba(255,255,255,0.02)");
  sheen.addColorStop(0.74, "rgba(255, 214, 160, 0.16)");
  sheen.addColorStop(1, "rgba(255, 200, 130, 0.04)");
  ctx.fillStyle = sheen;
  ctx.fillRect(-W / 2, y0, W, y1 - y0);
  // Stitching round the top, scratches, rubbed corners.
  ctx.setLineDash([Math.max(1.5, W * 0.012), Math.max(1.5, W * 0.01)]);
  ctx.strokeStyle = "rgba(200, 190, 170, 0.26)";
  ctx.lineWidth = Math.max(0.6, W * 0.004);
  const m = W * 0.022;
  ctx.beginPath();
  ctx.moveTo(-W / 2 + ins + m, y0 + m * 0.6);
  ctx.lineTo(W / 2 - ins - m, y0 + m * 0.6);
  ctx.lineTo(W / 2 - m * 1.4, y1 - m * 0.7);
  ctx.lineTo(-W / 2 + m * 1.4, y1 - m * 0.7);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const x = (rng() - 0.5) * W * 0.8;
    const y = y0 + (0.15 + rng() * 0.7) * (y1 - y0);
    ctx.strokeStyle = `rgba(190, 184, 176, ${0.08 + rng() * 0.14})`;
    ctx.lineWidth = 0.5 + rng() * 0.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.3) * W * 0.16, y + (rng() - 0.5) * W * 0.03);
    ctx.stroke();
  }
  scuff(ctx, rng, -W / 2 + W * 0.03, y1 - W * 0.015, W * 0.04, 18);
  scuff(ctx, rng, W / 2 - W * 0.03, y1 - W * 0.015, W * 0.04, 22);
  scuff(ctx, rng, W / 2 - ins - W * 0.02, y0 + W * 0.02, W * 0.03, 12);
  ctx.restore();
  return o.f;
}

/** What shows in the gap: only light. Hot along the bottom, the lid's underside lit above it. */
export function paintInside(canvas: HTMLCanvasElement, W: number, dpr: number): Frame | null {
  const o = open(canvas, W, dpr);
  if (!o) return null;
  const { ctx } = o;
  const y1 = -CASE.base * W;
  const y0 = y1 - CASE.lift * W - 1;
  const x0 = -W / 2 + W * 0.02;
  const w = W - W * 0.04;
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, "#6b3a06");
  g.addColorStop(0.35, "#d98a12");
  g.addColorStop(0.7, "#ffcf4a");
  g.addColorStop(1, "#fff6cf");
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, w, y1 - y0);
  // Brightest in the middle, where whatever it is lies.
  const core = ctx.createRadialGradient(0, y1, 0, 0, y1, W * 0.42);
  core.addColorStop(0, "rgba(255, 255, 240, 0.95)");
  core.addColorStop(0.4, "rgba(255, 240, 170, 0.5)");
  core.addColorStop(1, "rgba(255, 220, 120, 0)");
  ctx.fillStyle = core;
  ctx.fillRect(x0, y0, w, y1 - y0);
  const ends = ctx.createLinearGradient(x0, 0, x0 + w, 0);
  ends.addColorStop(0, "rgba(60, 28, 2, 0.7)");
  ends.addColorStop(0.16, "rgba(60, 28, 2, 0)");
  ends.addColorStop(0.84, "rgba(60, 28, 2, 0)");
  ends.addColorStop(1, "rgba(60, 28, 2, 0.7)");
  ctx.fillStyle = ends;
  ctx.fillRect(x0, y0, w, y1 - y0);
  return o.f;
}

/** Gold on an edge next to the gap: `rim` = under the lid's front edge, `base` = on the base's lip, locks and handle. */
export function paintEdgeLight(canvas: HTMLCanvasElement, W: number, dpr: number, which: "rim" | "base"): Frame | null {
  const o = open(canvas, W, dpr);
  if (!o) return null;
  const { ctx } = o;
  const y = -CASE.base * W;
  const reach = which === "rim" ? CASE.rim * W * 0.8 : CASE.base * W * 0.7;
  const g = which === "rim" ? ctx.createLinearGradient(0, y, 0, y - reach) : ctx.createLinearGradient(0, y, 0, y + reach);
  g.addColorStop(0, "rgba(255, 236, 160, 0.95)");
  g.addColorStop(0.18, "rgba(255, 196, 70, 0.55)");
  g.addColorStop(1, "rgba(255, 170, 40, 0)");
  ctx.fillStyle = g;
  if (which === "rim") ctx.fillRect(-W / 2, y - reach, W, reach);
  else ctx.fillRect(-W / 2, y, W, reach);
  return o.f;
}

/** The line of gold along the seam while it is shut (broken where the locks cross it), with a little bloom. */
export function paintSeam(canvas: HTMLCanvasElement, W: number, dpr: number): Frame | null {
  const o = open(canvas, W, dpr);
  if (!o) return null;
  const { ctx } = o;
  const y = -CASE.base * W;
  const half = W * 0.47;
  const bloom = Math.max(3, W * 0.028);
  const along = ctx.createLinearGradient(-half, 0, half, 0);
  along.addColorStop(0, "rgba(255, 200, 80, 0)");
  along.addColorStop(0.12, "rgba(255, 206, 90, 0.8)");
  along.addColorStop(0.5, "rgba(255, 236, 170, 1)");
  along.addColorStop(0.88, "rgba(255, 206, 90, 0.8)");
  along.addColorStop(1, "rgba(255, 200, 80, 0)");
  // bloom
  ctx.save();
  const b = ctx.createLinearGradient(0, y - bloom, 0, y + bloom);
  b.addColorStop(0, "rgba(255, 180, 50, 0)");
  b.addColorStop(0.5, "rgba(255, 196, 70, 0.5)");
  b.addColorStop(1, "rgba(255, 180, 50, 0)");
  ctx.fillStyle = b;
  ctx.fillRect(-half, y - bloom, half * 2, bloom * 2);
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = along;
  ctx.fillRect(-half, y - bloom, half * 2, bloom * 2);
  ctx.restore();
  ctx.fillStyle = along;
  ctx.fillRect(-half, y - Math.max(0.6, W * 0.004), half * 2, Math.max(1.2, W * 0.008));
  // The locks and the handle's posts sit over the seam.
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000";
  for (const s of [-1, 1]) ctx.fillRect(s * LOCK_X * W - W * 0.06, y - bloom, W * 0.12, bloom * 2);
  ctx.globalCompositeOperation = "source-over";
  return o.f;
}

/**
 * The wash of gold that leaves the case, as one soft picture `size` px square:
 * round the gap (its centre) and reaching toward (dx, dy) (a unit vector: where the logo is).
 */
export function paintSpill(canvas: HTMLCanvasElement, size: number, dpr: number, dx: number, dy: number): boolean {
  const sized = sizeCanvas(canvas, size, size, Math.max(0.25, dpr * 0.25));
  if (!sized) return false;
  const { ctx } = sized;
  const c = size / 2;
  const lobe = (x: number, y: number, r: number, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255, 214, 110, ${a})`);
    g.addColorStop(0.35, `rgba(255, 184, 60, ${a * 0.45})`);
    g.addColorStop(1, "rgba(255, 160, 30, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };
  lobe(c, c, size * 0.3, 0.7);
  lobe(c + dx * size * 0.16, c + dy * size * 0.16, size * 0.34, 0.42);
  canvas.style.visibility = "visible";
  return true;
}
