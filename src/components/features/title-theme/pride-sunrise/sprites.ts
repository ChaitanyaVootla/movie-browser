/** The herd that walks along the horizon, drawn once as walk frames: silhouettes, 8 steps a stride. Own drawing. */
export const CELL = 128;
export const FRAMES = 8;
export const KINDS = 2;
/** Feet, in cell px from the top. */
export const FEET = 122;

type Ctx = CanvasRenderingContext2D;

/** Where a hoof is at `phase` (0..1): on the ground going back for most of the stride, then lifted forwards. */
export function hoof(phase: number, reach: number, lift: number): { x: number; y: number } {
  const p = phase - Math.floor(phase);
  const ground = 0.62;
  if (p < ground) return { x: reach * (1 - (2 * p) / ground), y: 0 };
  const t = (p - ground) / (1 - ground);
  return { x: -reach + 2 * reach * (t * t * (3 - 2 * t)), y: lift * Math.sin(Math.PI * t) };
}

/** A leg of two bones from hip to hoof; `bend` = which way the joint gives. */
function leg(c: Ctx, hx: number, hy: number, fx: number, fy: number, a: number, b: number, bend: number, w0: number, w1: number): void {
  const dx = fx - hx;
  const dy = fy - hy;
  const d = Math.min(Math.hypot(dx, dy), a + b - 0.01);
  const at = Math.atan2(dy, dx) + bend * Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
  const kx = hx + Math.cos(at) * a;
  const ky = hy + Math.sin(at) * a;
  taper(c, hx, hy, kx, ky, w0, w1);
  taper(c, kx, ky, fx, fy, w1, w1 * 0.8);
  c.fillRect(fx - w1 * 0.55, fy - 2.2, w1 * 1.5, 2.6);
}
function taper(c: Ctx, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number): void {
  const l = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = (-(y1 - y0) / l) * 0.5;
  const ny = ((x1 - x0) / l) * 0.5;
  c.beginPath();
  c.moveTo(x0 + nx * w0, y0 + ny * w0);
  c.lineTo(x1 + nx * w1, y1 + ny * w1);
  c.lineTo(x1 - nx * w1, y1 - ny * w1);
  c.lineTo(x0 - nx * w0, y0 - ny * w0);
  c.closePath();
  c.fill();
  c.beginPath();
  c.arc(x1, y1, w1 / 2, 0, Math.PI * 2);
  c.fill();
}

function giraffe(c: Ctx, k: number): void {
  const nod = Math.sin(k * Math.PI * 4) * 1.2;
  // It paces: both legs of one side nearly together.
  for (const [side, off] of [
    [0, 0.5],
    [1, 0],
  ] as const) {
    const back = hoof(k + off + 0.08, 11, 6);
    const front = hoof(k + off, 11, 7);
    leg(c, 41 + side * 2, 70, 39 + side * 2 + back.x, FEET - back.y, 27, 27, 0.9, 11, 3.4);
    leg(c, 66 + side * 2, 66, 66 + side * 2 + front.x, FEET - front.y, 28, 29, -0.6, 10, 3.4);
  }
  // Body: high shoulder, falling back; then the neck and the head in one line.
  c.beginPath();
  c.moveTo(34, 60);
  c.bezierCurveTo(40, 54, 54, 52, 62, 45);
  c.bezierCurveTo(70, 36, 77, 24 + nod, 85, 11 + nod);
  c.lineTo(84.5, 5 + nod);
  c.lineTo(86.5, 4.6 + nod);
  c.lineTo(88, 9 + nod);
  c.lineTo(89.5, 4.8 + nod);
  c.lineTo(91.4, 5.2 + nod);
  c.lineTo(91, 10 + nod);
  c.bezierCurveTo(96, 12 + nod, 101, 16.5 + nod, 105, 20 + nod);
  c.bezierCurveTo(105.5, 22.5 + nod, 103, 24 + nod, 101, 23.4 + nod);
  c.bezierCurveTo(97, 22 + nod, 93.5, 21 + nod, 90.5, 20.5 + nod);
  c.bezierCurveTo(87, 34 + nod, 82, 46, 77, 56);
  c.bezierCurveTo(76, 67, 72, 75, 64, 76);
  c.bezierCurveTo(56, 78, 47, 77, 41, 78);
  c.bezierCurveTo(34, 76, 31, 66, 34, 60);
  c.fill();
  // Ear, tail.
  c.beginPath();
  c.ellipse(84.5, 10.6 + nod, 4.2, 1.5, 0.35, 0, Math.PI * 2);
  c.fill();
  const swish = Math.sin(k * Math.PI * 2) * 3;
  taper(c, 34, 61, 30 + swish * 0.4, 78, 2.6, 1.2);
  taper(c, 30 + swish * 0.4, 78, 29 + swish, 87, 1.4, 3.6);
}

function elephant(c: Ctx, k: number): void {
  const nod = Math.sin(k * Math.PI * 2) * 1.1;
  for (const [side, off] of [
    [0, 0.5],
    [1, 0],
  ] as const) {
    const back = hoof(k + off, 8, 4);
    const front = hoof(k + off + 0.22, 8, 4);
    leg(c, 33 + side * 2, 92, 32 + side * 2 + back.x, FEET - back.y, 17, 15, 0.35, 19, 9.5);
    leg(c, 66 + side * 2, 92, 66 + side * 2 + front.x, FEET - front.y, 17, 15, -0.2, 17, 9.5);
  }
  c.beginPath();
  c.moveTo(20, 84);
  c.bezierCurveTo(19, 66, 32, 57, 48, 58);
  c.bezierCurveTo(58, 58, 64, 60, 70, 58);
  c.bezierCurveTo(76, 50 + nod, 88, 48 + nod, 94, 55 + nod);
  c.bezierCurveTo(100, 62 + nod, 101, 74 + nod, 103, 88 + nod);
  c.bezierCurveTo(104, 97 + nod, 107, 103 + nod, 111, 102 + nod);
  c.bezierCurveTo(108, 108 + nod, 99, 106 + nod, 97, 94 + nod);
  c.bezierCurveTo(96, 86 + nod, 94, 83 + nod, 91, 83 + nod);
  c.bezierCurveTo(84, 90, 78, 98, 66, 100);
  c.bezierCurveTo(52, 104, 38, 104, 28, 100);
  c.bezierCurveTo(21, 97, 20, 90, 20, 84);
  c.fill();
  // Tusk and tail.
  c.beginPath();
  c.moveTo(93, 82 + nod);
  c.bezierCurveTo(99, 91 + nod, 106, 91 + nod, 110, 86 + nod);
  c.bezierCurveTo(106, 94 + nod, 97, 95 + nod, 91, 86 + nod);
  c.fill();
  taper(c, 21, 78, 17 + Math.sin(k * 6.28) * 2, 98, 2.6, 1.4);
}

/** One row per animal, one column per step. */
export function herdAtlas(): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = CELL * FRAMES;
  canvas.height = CELL * KINDS;
  const c = canvas.getContext("2d");
  if (!c) return null;
  c.fillStyle = "#fff";
  for (let f = 0; f < FRAMES; f++) {
    [giraffe, elephant].forEach((draw, row) => {
      c.setTransform(1, 0, 0, 1, f * CELL, row * CELL);
      draw(c, f / FRAMES);
    });
  }
  return canvas;
}
