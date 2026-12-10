/**
 * Drawing the bats (our own drawing, from the animal: a small cave bat
 * hanging by its feet with its wings wrapped round it like a cloak, head
 * down, ears lowest; in flight a furred body between two skin wings stretched
 * over long finger bones, scalloped along the trailing edge).
 *
 * They are dark things against a dark ground, so each is given the light of
 * the picture's burning sky along one side, and the wings in flight let a
 * little of it through.
 *
 * `drawHanging` works in units of one bat length with the origin at the feet
 * and y down. `paintFlight` paints the eight frames of a wingbeat once into
 * an atlas; a frame in the air is one `drawImage` from it.
 */

import { clamp, lerp } from "../kit/geometry";
import { FRAMES } from "./colony";

/** One atlas cell, in bat lengths, and where the body's middle is in it. */
export const CELL = { w: 2.5, h: 1.7, ox: 1.25, oy: 0.86 } as const;

const FUR = "#3d2c21";
const FUR_LIT = "#86603e";
const SKIN = "#241914";
const RIM = "255,146,64";

/**
 * One hanging bat. `peek` 0..1 = its right wing half out (a stretch in its
 * sleep); `awake` 0..1 = eyes showing; `rim` = which side the fire is on (1 = right).
 */
export function drawHanging(ctx: CanvasRenderingContext2D, peek: number, awake: number, rim = 1): void {
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Feet: two small hooks on the letter.
  ctx.strokeStyle = "#3a2a20";
  ctx.lineWidth = 0.028;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 0.035, 0.14);
    ctx.lineTo(s * 0.04, 0.02);
    ctx.quadraticCurveTo(s * 0.045, -0.025, s * 0.012, -0.012);
    ctx.stroke();
  }

  // The stretching wing, behind the body: an arm out and down, skin hanging from it in folds.
  if (peek > 0.01) {
    const wx = 0.2 + 0.24 * peek;
    const wy = 0.3 - 0.03 * peek;
    const tx = 0.2 + 0.4 * peek;
    const ty = 0.6 + 0.2 * peek;
    const mx = 0.14 + 0.2 * peek;
    const my = 0.8 + 0.07 * peek;
    ctx.beginPath();
    ctx.moveTo(0.1, 0.2);
    ctx.lineTo(wx, wy);
    ctx.quadraticCurveTo(lerp(wx, tx, 0.6) + 0.03 * peek, lerp(wy, ty, 0.5), tx, ty);
    ctx.quadraticCurveTo(lerp(tx, mx, 0.5) - 0.02, lerp(ty, my, 0.5) - 0.09 * peek, mx, my);
    ctx.quadraticCurveTo(0.1, my - 0.08 * peek, 0.05, 0.8);
    ctx.closePath();
    const g = ctx.createLinearGradient(0.1, 0, tx, 0);
    g.addColorStop(0, SKIN);
    g.addColorStop(1, "#6a3418");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(10,6,4,0.8)";
    ctx.lineWidth = 0.012;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(mx, my);
    ctx.moveTo(wx, wy);
    ctx.lineTo(lerp(tx, mx, 0.5), lerp(ty, my, 0.5) - 0.03);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${RIM},${(0.7 * peek).toFixed(2)})`;
    ctx.lineWidth = 0.014;
    ctx.beginPath();
    ctx.moveTo(0.1, 0.2);
    ctx.lineTo(wx, wy);
    ctx.quadraticCurveTo(lerp(wx, tx, 0.6) + 0.03 * peek, lerp(wy, ty, 0.5), tx, ty);
    ctx.stroke();
  }

  // The cloak: both wings folded round the body, wrists out at the shoulders, meeting in a point over the chin.
  const cloak = () => {
    ctx.beginPath();
    ctx.moveTo(-0.045, 0.1);
    ctx.quadraticCurveTo(-0.13, 0.13, -0.21, 0.24);
    ctx.quadraticCurveTo(-0.235, 0.27, -0.2, 0.31);
    ctx.bezierCurveTo(-0.225, 0.5, -0.13, 0.72, -0.045, 0.83);
    ctx.lineTo(0, 0.79);
    ctx.lineTo(0.045, 0.83);
    ctx.bezierCurveTo(0.13, 0.72, 0.225, 0.5, 0.2, 0.31);
    ctx.quadraticCurveTo(0.235, 0.27, 0.21, 0.24);
    ctx.quadraticCurveTo(0.13, 0.13, 0.045, 0.1);
    ctx.closePath();
  };
  cloak();
  const body = ctx.createLinearGradient(-0.22 * rim, 0, 0.22 * rim, 0);
  body.addColorStop(0, "#15100d");
  body.addColorStop(0.5, SKIN);
  body.addColorStop(1, "#5a3220");
  ctx.fillStyle = body;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Folds of skin over the finger bones, running down to the point.
  for (const [x0, x1, a] of [
    [-0.15, -0.07, 0.5],
    [-0.08, -0.03, 0.4],
    [0.08, 0.03, 0.5],
    [0.15, 0.07, 0.65],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x0, 0.24);
    ctx.quadraticCurveTo(x0 * 1.1, 0.55, x1, 0.8);
    ctx.strokeStyle = `rgba(124,86,60,${a})`;
    ctx.lineWidth = 0.014;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0 + 0.016, 0.26);
    ctx.quadraticCurveTo(x0 * 1.1 + 0.016, 0.55, x1 + 0.012, 0.8);
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    ctx.lineWidth = 0.012;
    ctx.stroke();
  }
  // Where the wings do not quite close: a strip of fur down the chest.
  const fur = ctx.createLinearGradient(0, 0.15, 0, 0.75);
  fur.addColorStop(0, FUR);
  fur.addColorStop(1, "#4a3424");
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.moveTo(-0.03, 0.12);
  ctx.quadraticCurveTo(-0.055, 0.45, 0, 0.78);
  ctx.quadraticCurveTo(0.055, 0.45, 0.03, 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(120,88,58,0.5)";
  ctx.lineWidth = 0.008;
  for (let k = 0; k < 9; k++) {
    const y = 0.18 + k * 0.06;
    ctx.beginPath();
    ctx.moveTo(((k * 7) % 5) * 0.008 - 0.016, y);
    ctx.lineTo(((k * 7) % 5) * 0.008 - 0.012, y + 0.04);
    ctx.stroke();
  }
  ctx.restore();
  // The fire's side: a thin warm edge down the cloak and on the wrist.
  ctx.beginPath();
  ctx.moveTo(rim * 0.06, 0.105);
  ctx.quadraticCurveTo(rim * 0.13, 0.13, rim * 0.21, 0.24);
  ctx.quadraticCurveTo(rim * 0.235, 0.27, rim * 0.2, 0.31);
  ctx.bezierCurveTo(rim * 0.225, 0.5, rim * 0.13, 0.72, rim * 0.045, 0.83);
  const edge = ctx.createLinearGradient(0, 0.1, 0, 0.85);
  edge.addColorStop(0, `rgba(${RIM},0.95)`);
  edge.addColorStop(0.5, `rgba(${RIM},0.75)`);
  edge.addColorStop(1, `rgba(${RIM},0.4)`);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 0.02;
  ctx.stroke();
  // The thumbs: a small claw at each wrist.
  ctx.strokeStyle = "#4a382c";
  ctx.lineWidth = 0.014;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 0.215, 0.25);
    ctx.lineTo(s * 0.25, 0.215);
    ctx.stroke();
  }

  // The head, lowest of all: muzzle down, the ears below it.
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 0.03, 0.9);
    ctx.quadraticCurveTo(s * 0.115, 0.92, s * 0.085, 1.02);
    ctx.quadraticCurveTo(s * 0.04, 0.98, s * 0.012, 0.93);
    ctx.closePath();
    ctx.fillStyle = s === rim ? "#3a2318" : "#100b09";
    ctx.fill();
    if (s === rim) {
      ctx.strokeStyle = `rgba(${RIM},0.6)`;
      ctx.lineWidth = 0.01;
      ctx.beginPath();
      ctx.moveTo(s * 0.04, 0.905);
      ctx.quadraticCurveTo(s * 0.115, 0.92, s * 0.085, 1.02);
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.ellipse(0, 0.875, 0.068, 0.07, 0, 0, Math.PI * 2);
  const head = ctx.createRadialGradient(rim * 0.03, 0.86, 0.005, 0, 0.875, 0.075);
  head.addColorStop(0, FUR_LIT);
  head.addColorStop(0.6, FUR);
  head.addColorStop(1, "#0d0908");
  ctx.fillStyle = head;
  ctx.fill();
  ctx.fillStyle = "#17100d";
  ctx.beginPath();
  ctx.ellipse(0, 0.925, 0.03, 0.024, 0, 0, Math.PI * 2);
  ctx.fill();
  drawEyes(ctx, awake);
}

/** Its eyes, when it is awake: two pinpoints of the fire. Same units as `drawHanging`. */
export function drawEyes(ctx: CanvasRenderingContext2D, awake: number): void {
  if (awake <= 0.02) return;
  ctx.fillStyle = `rgba(255,206,150,${(0.9 * awake).toFixed(2)})`;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(s * 0.03, 0.872, 0.0085, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The box a sleeping bat is painted in, in bat lengths (origin at its feet). */
export const HANG = { x: -0.32, y: -0.06, w: 0.64, h: 1.14 } as const;

/** A sleeping bat (wings shut, eyes shut) painted once at `px` device pixels per bat length. */
export function paintHanging(px: number): HTMLCanvasElement | null {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(HANG.w * px));
  c.height = Math.max(1, Math.ceil(HANG.h * px));
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(px, 0, 0, px, -HANG.x * px, -HANG.y * px);
  drawHanging(ctx, 0, 0);
  return c;
}

/** A wing in flight (the right one; mirror for the left). `lift` -1 (down) .. 1 (up). Body lengths; origin at the body's middle. */
function wing(ctx: CanvasRenderingContext2D, lift: number): void {
  // Shoulder, wrist, and the three long fingers' tips: the arm folds a little on the way up.
  const fold = 0.12 * Math.max(0, lift);
  const sx = 0.07;
  const sy = -0.08;
  const wx = 0.5 - fold;
  const wy = sy - 0.34 * lift - 0.06;
  const t1x = 1.08 - fold * 2.2;
  const t1y = wy - 0.1 * lift + 0.14 + 0.2 * (1 - Math.abs(lift)) * 0.3;
  const t2x = 0.84 - fold * 1.6;
  const t2y = wy + 0.36 - 0.06 * lift;
  const t3x = 0.5 - fold;
  const t3y = wy + 0.48 - 0.1 * lift;
  const hx = 0.06;
  const hy = 0.24;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(lerp(sx, wx, 0.5), lerp(sy, wy, 0.5) - 0.05, wx, wy);
  ctx.quadraticCurveTo(lerp(wx, t1x, 0.5), lerp(wy, t1y, 0.5) - 0.07, t1x, t1y);
  // The trailing edge: skin slung between the finger tips, and back to the hip.
  ctx.quadraticCurveTo(lerp(t1x, t2x, 0.5) - 0.07, lerp(t1y, t2y, 0.5) - 0.07, t2x, t2y);
  ctx.quadraticCurveTo(lerp(t2x, t3x, 0.5) - 0.02, lerp(t2y, t3y, 0.5) - 0.1, t3x, t3y);
  ctx.quadraticCurveTo(lerp(t3x, hx, 0.5) + 0.04, lerp(t3y, hy, 0.5) - 0.12, hx, hy);
  ctx.closePath();
  const g = ctx.createLinearGradient(sx, 0, t1x, 0);
  g.addColorStop(0, "#1c1410");
  g.addColorStop(0.5, "#472416");
  g.addColorStop(1, "#7a3c1c");
  ctx.fillStyle = g;
  ctx.fill();
  // The bones.
  ctx.strokeStyle = "rgba(8,5,4,0.9)";
  ctx.lineWidth = 0.022;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(lerp(sx, wx, 0.5), lerp(sy, wy, 0.5) - 0.05, wx, wy);
  ctx.stroke();
  ctx.lineWidth = 0.013;
  for (const [x, y] of [
    [t1x, t1y],
    [t2x, t2y],
    [t3x, t3y],
  ]) {
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  // The fire along the leading edge.
  ctx.strokeStyle = `rgba(${RIM},0.8)`;
  ctx.lineWidth = 0.016;
  ctx.beginPath();
  ctx.moveTo(lerp(sx, wx, 0.4), lerp(sy, wy, 0.4) - 0.05);
  ctx.quadraticCurveTo(lerp(sx, wx, 0.8), lerp(sy, wy, 0.8) - 0.03, wx, wy - 0.008);
  ctx.quadraticCurveTo(lerp(wx, t1x, 0.5), lerp(wy, t1y, 0.5) - 0.078, t1x, t1y);
  ctx.stroke();
}

/** One frame of the beat: 0 = wings at the top, 4 = at the bottom. The context is in body lengths, origin at the body's middle. */
function flyingBat(ctx: CanvasRenderingContext2D, frame: number): void {
  // Down fast and flat, up slower and folded: not a sine.
  const ph = frame / FRAMES;
  const lift = ph < 0.45 ? Math.cos((ph / 0.45) * Math.PI) : -Math.cos(((ph - 0.45) / 0.55) * Math.PI);
  const bob = -0.05 * lift;
  ctx.save();
  ctx.translate(0, bob);
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s, 1);
    wing(ctx, clamp(lift, -1, 1));
    ctx.restore();
  }
  // Ears, head, body.
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 0.02, -0.24);
    ctx.quadraticCurveTo(s * 0.1, -0.36, s * 0.075, -0.2);
    ctx.closePath();
    ctx.fillStyle = "#1a110d";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0.02, 0.085, 0.2, 0, 0, Math.PI * 2);
  const body = ctx.createLinearGradient(-0.09, 0, 0.09, 0);
  body.addColorStop(0, "#0e0a08");
  body.addColorStop(0.6, FUR);
  body.addColorStop(1, "#5a3a24");
  ctx.fillStyle = body;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -0.19, 0.07, 0.065, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#231813";
  ctx.fill();
  // The legs and the skin between them.
  ctx.beginPath();
  ctx.moveTo(-0.05, 0.16);
  ctx.lineTo(-0.035, 0.34);
  ctx.quadraticCurveTo(0, 0.28, 0.035, 0.34);
  ctx.lineTo(0.05, 0.16);
  ctx.closePath();
  ctx.fillStyle = "#130d0a";
  ctx.fill();
  ctx.restore();
}

/** Paints the wingbeat's frames side by side at `px` device pixels per bat length. */
export function paintFlight(px: number): HTMLCanvasElement | null {
  const c = document.createElement("canvas");
  const cw = Math.ceil(CELL.w * px);
  const ch = Math.ceil(CELL.h * px);
  c.width = cw * FRAMES;
  c.height = ch;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  for (let f = 0; f < FRAMES; f++) {
    ctx.setTransform(px, 0, 0, px, f * cw + CELL.ox * px, CELL.oy * px);
    flyingBat(ctx, f);
  }
  return c;
}
