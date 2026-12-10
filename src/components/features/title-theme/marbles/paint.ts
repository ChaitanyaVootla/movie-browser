/**
 * Painting the glass bowl (once: a back layer under the marbles and a front
 * layer over them) and the marbles (small sprites, painted once per size).
 * Our own drawing: a plain blown-glass fishbowl with a rolled lip, a little
 * dusty, and old glass marbles.
 *
 * Bowl space: the bowl's centre is the origin, its radius is R px, y down.
 */

import { createRng } from "../kit/rng";
import { FOOT_Y, MOUTH, MOUTH_Y } from "./sim";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
/** The mouth's ellipse, seen a little from above: its height over its width. */
const MOUTH_RY = 0.2;

function bodyPath(ctx: Ctx, R: number, close = true): void {
  // The circle from one end of the mouth round the bottom to the other, the foot flattened.
  const a0 = Math.atan2(MOUTH_Y, MOUTH);
  const foot = Math.acos(FOOT_Y);
  ctx.beginPath();
  ctx.arc(0, 0, R, a0, Math.PI / 2 - foot);
  ctx.arc(0, 0, R, Math.PI / 2 + foot, Math.PI - a0);
  if (close) ctx.closePath();
}

/** Under the marbles: the shadow on the ledge, the glass's far wall, the back of the lip. */
export function paintBowlBack(ctx: Ctx, R: number): void {
  // The shadow and the light the glass gathers under itself.
  ctx.save();
  ctx.translate(0, FOOT_Y * R);
  ctx.scale(1, 0.13);
  const sh = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.25);
  sh.addColorStop(0, "rgba(0,0,0,0.6)");
  sh.addColorStop(0.5, "rgba(0,0,0,0.3)");
  sh.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.arc(0, 0, R * 1.25, 0, TAU);
  ctx.fill();
  const ca = ctx.createRadialGradient(R * 0.15, 0, 0, R * 0.15, 0, R * 0.5);
  ca.addColorStop(0, "rgba(255, 226, 190, 0.5)");
  ca.addColorStop(1, "rgba(255, 226, 190, 0)");
  ctx.fillStyle = ca;
  ctx.beginPath();
  ctx.arc(R * 0.15, 0, R * 0.5, 0, TAU);
  ctx.fill();
  ctx.restore();
  // The glass body: almost nothing in the middle, denser where we look along it.
  bodyPath(ctx, R);
  const g = ctx.createRadialGradient(0, 0, R * 0.55, 0, 0, R);
  g.addColorStop(0, "rgba(190, 215, 225, 0.035)");
  g.addColorStop(0.8, "rgba(190, 215, 225, 0.09)");
  g.addColorStop(1, "rgba(215, 235, 245, 0.3)");
  ctx.fillStyle = g;
  ctx.fill();
  // The far side of the lip.
  ctx.strokeStyle = "rgba(225, 240, 248, 0.42)";
  ctx.lineWidth = Math.max(1, R * 0.03);
  ctx.beginPath();
  ctx.ellipse(0, MOUTH_Y * R, MOUTH * R, MOUTH * R * MOUTH_RY, 0, Math.PI, TAU);
  ctx.stroke();
}

/** Over the marbles: the near wall's reflections, the lip, the thick foot, dust. */
export function paintBowlFront(ctx: Ctx, R: number, seed: number): void {
  const rand = createRng(seed);
  ctx.lineCap = "round";
  // The outline: brighter down the sides where the glass is seen edge on.
  bodyPath(ctx, R, false);
  const edge = ctx.createLinearGradient(-R, 0, R, 0);
  edge.addColorStop(0, "rgba(235, 245, 250, 0.85)");
  edge.addColorStop(0.2, "rgba(235, 245, 250, 0.25)");
  edge.addColorStop(0.75, "rgba(235, 245, 250, 0.2)");
  edge.addColorStop(1, "rgba(255, 236, 210, 0.75)");
  ctx.strokeStyle = edge;
  ctx.lineWidth = Math.max(1, R * 0.026);
  ctx.stroke();
  ctx.save();
  bodyPath(ctx, R);
  ctx.clip();
  // The thick glass of the foot.
  const foot = ctx.createLinearGradient(0, R * 0.74, 0, R * FOOT_Y);
  foot.addColorStop(0, "rgba(220, 238, 246, 0)");
  foot.addColorStop(0.7, "rgba(220, 238, 246, 0.2)");
  foot.addColorStop(1, "rgba(245, 250, 252, 0.5)");
  ctx.fillStyle = foot;
  ctx.fillRect(-R, R * 0.74, 2 * R, R * 0.3);
  // The window: a long soft reflection down the left shoulder, a short one opposite.
  ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
  ctx.lineWidth = Math.max(1.5, R * 0.075);
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.8, Math.PI * 1.03, Math.PI * 1.27);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = Math.max(1, R * 0.035);
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.68, Math.PI * 1.06, Math.PI * 1.22);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 232, 205, 0.3)";
  ctx.lineWidth = Math.max(1, R * 0.045);
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.84, Math.PI * 0.08, Math.PI * 0.2);
  ctx.stroke();
  // Dust and a few fine scratches: it has stood on a desk for two years.
  for (let i = 0; i < 90; i++) {
    const a = rand() * TAU;
    const r = Math.sqrt(rand()) * R * 0.95;
    ctx.fillStyle = `rgba(240, 240, 235, ${0.05 + rand() * 0.13})`;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, Math.max(0.4, R * 0.008 * (0.5 + rand())), 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 9; i++) {
    const a = rand() * TAU;
    const r = rand() * R * 0.8;
    const d = rand() * TAU;
    const len = R * (0.08 + rand() * 0.2);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.06 + rand() * 0.1})`;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.lineTo(Math.cos(a) * r + Math.cos(d) * len, Math.sin(a) * r + Math.sin(d) * len);
    ctx.stroke();
  }
  ctx.restore();
  // The near side of the rolled lip, with its highlight.
  ctx.strokeStyle = "rgba(235, 246, 252, 0.8)";
  ctx.lineWidth = Math.max(1.2, R * 0.04);
  ctx.beginPath();
  ctx.ellipse(0, MOUTH_Y * R, MOUTH * R, MOUTH * R * MOUTH_RY, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
  ctx.lineWidth = Math.max(0.8, R * 0.018);
  ctx.beginPath();
  ctx.ellipse(0, MOUTH_Y * R, MOUTH * R, MOUTH * R * MOUTH_RY, 0, Math.PI * 0.58, Math.PI * 0.86);
  ctx.stroke();
}

/** The marble glasses: [body, deep tone, inner swirl or null]. */
const GLASS: readonly [string, string, string | null][] = [
  ["#bfe0e4", "#4f8c98", null],
  ["#d9e7e6", "#7fa3a4", null],
  ["#bcd9c4", "#4f8a66", null],
  ["#cfe3ea", "#5d8fa8", null],
  ["#e2c58d", "#9a6a24", null],
  ["#c8d4dc", "#56687a", "#2f6fa0"],
  ["#d3dfe2", "#6f8d99", null],
  ["#d7e6e0", "#6d9a92", "#c2562e"],
  ["#c5dde0", "#3f7f8c", null],
  ["#dfe6df", "#8aa39a", "#e9f1f2"],
];
export const MARBLE_KINDS = GLASS.length;

export interface MarbleSprites {
  /** Per kind: the glass with whatever is inside it (turns as it rolls). */
  body: HTMLCanvasElement[];
  /** The light on it (does not turn). */
  shine: HTMLCanvasElement;
  /** Sprite side in CSS px, and its backing scale. */
  side: number;
  dpr: number;
}

/** Marble sprites for radius r px at `dpr`. */
export function paintMarbles(r: number, dpr: number): MarbleSprites {
  const side = Math.ceil(r * 2 + 4);
  const make = (draw: (ctx: Ctx) => void): HTMLCanvasElement => {
    const c = document.createElement("canvas");
    c.width = Math.ceil(side * dpr);
    c.height = Math.ceil(side * dpr);
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.translate(side / 2, side / 2);
      draw(ctx);
    }
    return c;
  };
  const body = GLASS.map(([light, deep, swirl], kind) =>
    make((ctx) => {
      const rand = createRng(311 + kind * 17);
      const g = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r);
      g.addColorStop(0, deep);
      g.addColorStop(0.7, deep);
      g.addColorStop(1, light);
      ctx.fillStyle = g;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.clip();
      if (swirl) {
        // A ribbon of colour through the middle.
        ctx.strokeStyle = swirl;
        ctx.lineWidth = r * 0.22;
        ctx.lineCap = "round";
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, -r * 0.2);
        ctx.bezierCurveTo(-r * 0.1, -r * 0.6, r * 0.1, r * 0.6, r * 0.55, r * 0.15);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // Seeds: tiny bubbles in old glass.
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = "rgba(255,255,255,0.5)";
        ctx.beginPath();
        ctx.arc((rand() - 0.5) * r * 1.2, (rand() - 0.5) * r * 1.2, Math.max(0.35, r * 0.06), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    })
  );
  const shine = make((ctx) => {
    // The light it gathers at the bottom, the dark rim, the window's glint on top.
    const low = ctx.createRadialGradient(r * 0.2, r * 0.5, 0, r * 0.2, r * 0.5, r * 0.65);
    low.addColorStop(0, "rgba(255, 244, 225, 0.75)");
    low.addColorStop(1, "rgba(255, 244, 225, 0)");
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.clip();
    ctx.fillStyle = low;
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
    const rim = ctx.createRadialGradient(0, 0, r * 0.62, 0, 0, r);
    rim.addColorStop(0, "rgba(0, 10, 16, 0)");
    rim.addColorStop(1, "rgba(0, 10, 16, 0.5)");
    ctx.fillStyle = rim;
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
    ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.beginPath();
    ctx.ellipse(-r * 0.36, -r * 0.42, r * 0.24, r * 0.14, -0.6, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = Math.max(0.5, r * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, r - ctx.lineWidth / 2, Math.PI * 0.15, Math.PI * 0.55);
    ctx.stroke();
  });
  return { body, shine, side, dpr };
}

/** One marble at (x, y) px. */
export function drawMarble(ctx: Ctx, sprites: MarbleSprites, kind: number, x: number, y: number, spin: number): void {
  const half = sprites.side / 2;
  const body = sprites.body[kind % sprites.body.length];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.drawImage(body, -half, -half, sprites.side, sprites.side);
  ctx.restore();
  ctx.drawImage(sprites.shine, x - half, y - half, sprites.side, sprites.side);
}
