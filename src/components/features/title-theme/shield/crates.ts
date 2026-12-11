/**
 * The stack of crates the shield rests on. Our own drawing: two wartime
 * packing crates in olive drab, nailed planks with end cleats and rope
 * handles, stencilled with plain handling marks (no real unit markings), the
 * paint chipped to bare wood at the edges, scuffed and dusty.
 *
 * Crate space: x from the stack's left edge, y up negative from the ground, in shield radii R.
 */

import { createRng, type Rng } from "../kit/rng";
import { weather } from "../idol/paint";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** The stack, in shield radii: the lower crate, the upper one on its left end, the depth of a top face as drawn. */
export const LOWER = { x: 0, w: 2.55, h: 0.92 };
export const UPPER = { x: 0.12, w: 1.18, h: 0.74 };
export const TOP = 0.15;
/** Where the shield's rim stands on the lower crate's top (x from the stack's left, y above the ground). */
export const STAND = { x: 1.8, y: LOWER.h + TOP * 0.5 };
/** The stack's box (for the canvas): width and height in radii. */
export const STACK = { w: LOWER.w + 0.1, h: LOWER.h + UPPER.h + TOP * 2 + 0.08 };

const PAINT = ["#5c6040", "#4a4e33", "#383b26"];
const WOOD = "#8b7350";

function crate(ctx: Ctx, R: number, rand: Rng, x: number, w: number, h: number, base: number, marks: readonly string[]): void {
  const X = x * R;
  const W = w * R;
  const H = h * R;
  const Y = -base * R - H;
  const top = TOP * R;
  // The top face, seen a little from above: lighter, with the lid's planks running back.
  ctx.beginPath();
  ctx.moveTo(X, Y);
  ctx.lineTo(X + top * 0.35, Y - top);
  ctx.lineTo(X + W - top * 0.1, Y - top);
  ctx.lineTo(X + W, Y);
  ctx.closePath();
  const tg = ctx.createLinearGradient(0, Y - top, 0, Y);
  tg.addColorStop(0, "#6d704c");
  tg.addColorStop(1, "#7b7e58");
  ctx.fillStyle = tg;
  ctx.fill();
  // The front: planks with dark gaps between them.
  const planks = h > 0.85 ? 4 : 3;
  for (let i = 0; i < planks; i++) {
    const py = Y + (H / planks) * i;
    const ph = H / planks;
    const g = ctx.createLinearGradient(0, py, 0, py + ph);
    const tone = rand() * 0.5;
    g.addColorStop(0, PAINT[0]);
    g.addColorStop(0.5 + tone * 0.3, PAINT[1]);
    g.addColorStop(1, PAINT[2]);
    ctx.fillStyle = g;
    ctx.fillRect(X, py, W, ph - Math.max(0.6, R * 0.012));
    ctx.fillStyle = "rgba(10, 10, 6, 0.9)";
    ctx.fillRect(X, py + ph - Math.max(0.6, R * 0.012), W, Math.max(0.6, R * 0.012));
    // The wood's grain, through the paint.
    for (let k = 0; k < 9; k++) {
      ctx.strokeStyle = rand() < 0.5 ? `rgba(20, 20, 10, ${0.12 + rand() * 0.2})` : `rgba(150, 150, 110, ${0.06 + rand() * 0.1})`;
      ctx.lineWidth = Math.max(0.4, R * 0.006);
      const gy = py + rand() * ph * 0.9;
      const gx = X + rand() * W * 0.7;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.bezierCurveTo(gx + W * 0.1, gy + (rand() - 0.5) * ph * 0.2, gx + W * 0.2, gy + (rand() - 0.5) * ph * 0.2, gx + W * (0.15 + rand() * 0.3), gy + (rand() - 0.5) * ph * 0.15);
      ctx.stroke();
    }
  }
  // End cleats: an upright batten at each end, nailed.
  const cw = Math.min(0.2 * R, W * 0.13);
  for (const cx of [X, X + W - cw]) {
    const g = ctx.createLinearGradient(cx, 0, cx + cw, 0);
    g.addColorStop(0, "#666a48");
    g.addColorStop(1, "#484b31");
    ctx.fillStyle = g;
    ctx.fillRect(cx, Y, cw, H);
    ctx.strokeStyle = "rgba(8, 8, 4, 0.7)";
    ctx.lineWidth = Math.max(0.5, R * 0.01);
    ctx.strokeRect(cx, Y, cw, H);
    for (let i = 0; i < planks; i++) {
      const ny = Y + (H / planks) * (i + 0.5);
      for (const nx of [cx + cw * 0.3, cx + cw * 0.7]) {
        ctx.fillStyle = "rgba(14, 12, 8, 0.9)";
        ctx.beginPath();
        ctx.arc(nx, ny + (rand() - 0.5) * R * 0.02, Math.max(0.6, R * 0.013), 0, TAU);
        ctx.fill();
        // A rust run under the nail.
        ctx.fillStyle = "rgba(110, 60, 24, 0.3)";
        ctx.fillRect(nx - R * 0.006, ny, R * 0.012, R * (0.03 + rand() * 0.06));
      }
    }
  }
  // A rope handle on the front.
  ctx.strokeStyle = "#8c7a54";
  ctx.lineWidth = Math.max(1, R * 0.035);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(X + W * 0.4, Y + H * 0.36);
  ctx.quadraticCurveTo(X + W * 0.5, Y + H * 0.62, X + W * 0.6, Y + H * 0.36);
  ctx.stroke();
  ctx.strokeStyle = "rgba(40, 30, 14, 0.55)";
  ctx.lineWidth = Math.max(0.5, R * 0.008);
  ctx.setLineDash([R * 0.02, R * 0.02]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Stencilled marks: pale paint, patchy.
  ctx.fillStyle = "rgba(206, 200, 160, 0.78)";
  ctx.textBaseline = "middle";
  marks.forEach((text, i) => {
    const size = R * (i === 0 ? 0.17 : 0.12);
    ctx.font = `700 ${size.toFixed(1)}px "Arial Narrow", "Roboto Condensed", Impact, sans-serif`;
    const tx = X + cw + R * 0.08 + (i === 1 ? W * 0.52 : 0);
    const ty = Y + H * (i === 0 ? 0.2 : 0.8);
    if ("letterSpacing" in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${(size * 0.12).toFixed(1)}px`;
    ctx.fillText(text, tx, ty, W - cw * 2 - R * 0.16);
    // Stencil bridges and wear: thin breaks through the letters.
    ctx.globalCompositeOperation = "destination-out";
    for (let k = 0; k < text.length * 2; k++) {
      ctx.fillStyle = `rgba(0,0,0,${0.5 + rand() * 0.5})`;
      ctx.fillRect(tx + rand() * Math.min(W * 0.5, X + W - cw - tx - 2), ty - size * 0.6, Math.max(0.5, R * 0.008), size * 1.2);
    }
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = PAINT[1];
    ctx.fillRect(tx - 2, ty - size * 0.7, Math.min(W * 0.55, X + W - cw - tx), size * 1.4);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(206, 200, 160, 0.78)";
  });
  // Chipped paint: bare wood along the edges and corners, scuffs across the face.
  for (let i = 0; i < 60; i++) {
    const edge = rand();
    const px = edge < 0.3 ? X + rand() * W : edge < 0.5 ? X + (rand() < 0.5 ? rand() * cw : W - rand() * cw) : X + rand() * W;
    const py = edge < 0.3 ? Y + (rand() < 0.5 ? rand() * R * 0.05 : H - rand() * R * 0.06) : Y + rand() * H;
    const r = R * (0.008 + rand() * rand() * (edge < 0.5 ? 0.05 : 0.025));
    ctx.fillStyle = rand() < 0.6 ? WOOD : "#a08a64";
    ctx.globalAlpha = 0.45 + rand() * 0.5;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const t = (k / 6) * TAU;
      ctx.lineTo(px + Math.cos(t) * r * (0.6 + rand()) * 1.8, py + Math.sin(t) * r * (0.5 + rand() * 0.7));
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 14; i++) {
    const px = X + rand() * W;
    const py = Y + rand() * H;
    ctx.strokeStyle = `rgba(190, 186, 150, ${0.1 + rand() * 0.2})`;
    ctx.lineWidth = Math.max(0.5, R * 0.007);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + (rand() - 0.5) * R * 0.5, py + (rand() - 0.5) * R * 0.2);
    ctx.stroke();
  }
  // Light from the upper left; dirt and shadow low down and to the right.
  const sh = ctx.createLinearGradient(X, Y, X + W, Y + H);
  sh.addColorStop(0, "rgba(255, 250, 220, 0.07)");
  sh.addColorStop(0.5, "rgba(0,0,0,0)");
  sh.addColorStop(1, "rgba(0, 0, 0, 0.45)");
  ctx.fillStyle = sh;
  ctx.fillRect(X, Y, W, H);
  const dirt = ctx.createLinearGradient(0, Y + H * 0.6, 0, Y + H);
  dirt.addColorStop(0, "rgba(60, 48, 30, 0)");
  dirt.addColorStop(1, "rgba(60, 48, 30, 0.5)");
  ctx.fillStyle = dirt;
  ctx.fillRect(X, Y + H * 0.6, W, H * 0.4);
}

/** The stack. Context origin: the stack's left end on the ground; R = the shield's radius in px. */
export function paintCrates(ctx: Ctx, R: number, seed: number): void {
  const rand = createRng(seed);
  // The ground shadow under the stack.
  ctx.save();
  ctx.translate(LOWER.w * R * 0.5, 0);
  ctx.scale(LOWER.w * R * 0.62, R * 0.09);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, "rgba(0,0,0,0.75)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TAU);
  ctx.fill();
  ctx.restore();
  crate(ctx, R, rand, LOWER.x, LOWER.w, LOWER.h, 0, ["THIS SIDE UP", "LOT 7-43"]);
  // The upper crate's shadow on the lower one's top.
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fillRect(UPPER.x * R, -(LOWER.h + TOP) * R, (UPPER.w + 0.15) * R, TOP * R);
  crate(ctx, R, rand, UPPER.x, UPPER.w, UPPER.h, LOWER.h + TOP * 0.55, ["FRAGILE", "1 EA."]);
  weather(ctx, seed, 0.9);
}
