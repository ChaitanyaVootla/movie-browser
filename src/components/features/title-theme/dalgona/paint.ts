/**
 * Painting the dalgona: the sugar disc, its tin and the needle. Our own
 * drawing. Each is painted ONCE into its own canvas (when the size or the pixel
 * ratio changes); the runner composes them.
 *
 * Sugar, not plastic: amber that goes to burnt caramel at the rim, mottled,
 * full of small bubbles and pits (the baking soda), poured by hand so the edge
 * is not a perfect circle, pressed flat so it has a wet, glassy light on it.
 * The light is from the upper left, as in the hero.
 */

import { createRng } from "../kit/rng";
import type { Pt } from "./shape";

type Ctx = CanvasRenderingContext2D;

/** The candy's edge: radius at an angle, a little uneven (candy units). */
export function edgeRadius(angle: number): number {
  return 1 + 0.018 * Math.sin(angle * 3 + 0.7) + 0.012 * Math.sin(angle * 7 + 2.1) + 0.006 * Math.sin(angle * 13);
}

export function candyPath(ctx: Ctx, R: number): void {
  ctx.beginPath();
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r = edgeRadius(a) * R;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

export function tracePolyline(ctx: Ctx, pts: readonly Pt[], R: number, close: boolean): void {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x * R, p.y * R) : ctx.moveTo(p.x * R, p.y * R)));
  if (close) ctx.closePath();
}

/**
 * The candy, centred on the origin, radius R px. The context is in CSS px.
 * `outline` is the pressed shape.
 */
export function paintCandy(ctx: Ctx, R: number, outline: readonly Pt[], seed: number): void {
  const rand = createRng(seed);
  ctx.save();
  candyPath(ctx, R);
  ctx.clip();
  // Body: golden in the middle, darker where it is thin and cooked at the rim.
  const g = ctx.createRadialGradient(-R * 0.18, -R * 0.2, R * 0.05, 0, 0, R * 1.04);
  g.addColorStop(0, "#e6b566");
  g.addColorStop(0.45, "#d39a46");
  g.addColorStop(0.8, "#b97830");
  g.addColorStop(1, "#8a5122");
  ctx.fillStyle = g;
  ctx.fillRect(-R * 1.1, -R * 1.1, R * 2.2, R * 2.2);
  // Mottling: lighter foam and darker caramel in soft patches.
  for (let i = 0; i < 46; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * R * 0.98;
    const r = R * (0.08 + rand() * 0.2);
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const light = rand() < 0.5;
    const m = ctx.createRadialGradient(x, y, 0, x, y, r);
    m.addColorStop(0, light ? "rgba(250, 214, 140, 0.2)" : "rgba(120, 62, 20, 0.17)");
    m.addColorStop(1, light ? "rgba(250, 214, 140, 0)" : "rgba(120, 62, 20, 0)");
    ctx.fillStyle = m;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Fine grain: the crust of tiny burst bubbles.
  for (let i = 0; i < 420; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * R;
    ctx.fillStyle = rand() < 0.5 ? "rgba(255, 226, 160, 0.16)" : "rgba(96, 48, 14, 0.16)";
    const s = 0.5 + rand() * 0.9;
    ctx.fillRect(Math.cos(a) * d, Math.sin(a) * d, s, s);
  }
  // Bubbles and pits. A pit is dark on its upper-left wall and lit on the lower-right one.
  const bubbles = Math.round(70 + R * 0.5);
  for (let i = 0; i < bubbles; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * R * 0.95;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const big = rand() < 0.16;
    const r = Math.max(0.7, R * (big ? 0.028 + rand() * 0.03 : 0.008 + rand() * 0.016));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(104, 52, 16, ${(0.38 + rand() * 0.3).toFixed(2)})`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + r * 0.22, y + r * 0.24, r * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(214, 142, 62, 0.75)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, r, 0.15, Math.PI * 0.75);
    ctx.strokeStyle = "rgba(255, 232, 176, 0.7)";
    ctx.lineWidth = Math.max(0.6, r * 0.28);
    ctx.stroke();
  }
  // The round press that flattened it: a faint ring.
  ctx.beginPath();
  ctx.arc(R * 0.01, R * 0.012, R * 0.87, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(110, 56, 18, 0.2)";
  ctx.lineWidth = R * 0.022;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(R * 0.02, R * 0.022, R * 0.87, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255, 226, 164, 0.13)";
  ctx.lineWidth = R * 0.012;
  ctx.stroke();
  // The umbrella, pressed in: a groove, shadowed on its upper-left wall, lit on the lower-right.
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  tracePolyline(ctx, outline, R, true);
  ctx.strokeStyle = "rgba(126, 66, 22, 0.5)";
  ctx.lineWidth = R * 0.062;
  ctx.stroke();
  ctx.save();
  ctx.translate(R * 0.012, R * 0.014);
  tracePolyline(ctx, outline, R, true);
  ctx.strokeStyle = "rgba(255, 228, 168, 0.55)";
  ctx.lineWidth = R * 0.02;
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(-R * 0.006, -R * 0.007);
  tracePolyline(ctx, outline, R, true);
  ctx.strokeStyle = "rgba(84, 40, 10, 0.72)";
  ctx.lineWidth = R * 0.026;
  ctx.stroke();
  ctx.restore();
  // Thin and cooked at the rim.
  const rim = ctx.createRadialGradient(0, 0, R * 0.8, 0, 0, R * 1.03);
  rim.addColorStop(0, "rgba(110, 54, 16, 0)");
  rim.addColorStop(1, "rgba(98, 46, 12, 0.5)");
  ctx.fillStyle = rim;
  ctx.fillRect(-R * 1.1, -R * 1.1, R * 2.2, R * 2.2);
  // The glassy light: a soft window of it upper left, a hard little streak inside.
  const sheen = ctx.createRadialGradient(-R * 0.42, -R * 0.48, 0, -R * 0.42, -R * 0.48, R * 0.7);
  sheen.addColorStop(0, "rgba(255, 246, 220, 0.34)");
  sheen.addColorStop(0.5, "rgba(255, 240, 200, 0.1)");
  sheen.addColorStop(1, "rgba(255, 240, 200, 0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(-R * 1.1, -R * 1.1, R * 2.2, R * 2.2);
  ctx.save();
  ctx.rotate(-0.72);
  const streak = ctx.createLinearGradient(0, -R * 0.78, 0, -R * 0.62);
  streak.addColorStop(0, "rgba(255, 255, 255, 0)");
  streak.addColorStop(0.5, "rgba(255, 252, 238, 0.4)");
  streak.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = streak;
  ctx.beginPath();
  ctx.ellipse(0, -R * 0.7, R * 0.34, R * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
  // The edge itself: a bright lip upper left, a dark one lower right.
  candyPath(ctx, R - 0.6);
  const lip = ctx.createLinearGradient(-R, -R, R, R);
  lip.addColorStop(0, "rgba(255, 236, 190, 0.75)");
  lip.addColorStop(0.5, "rgba(190, 120, 50, 0.2)");
  lip.addColorStop(1, "rgba(70, 30, 6, 0.7)");
  ctx.strokeStyle = lip;
  ctx.lineWidth = 1.3;
  ctx.stroke();
}

/** The open tin under the candy: dull, scuffed steel. Centred on the origin; T = its outer radius. */
export function paintTin(ctx: Ctx, T: number, seed: number): void {
  const rand = createRng(seed ^ 0x5bd1);
  // Its shadow on the page.
  const sh = ctx.createRadialGradient(T * 0.06, T * 0.1, T * 0.8, T * 0.06, T * 0.1, T * 1.22);
  sh.addColorStop(0, "rgba(0, 0, 0, 0.55)");
  sh.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = sh;
  ctx.fillRect(-T * 1.3, -T * 1.3, T * 2.6, T * 2.6);
  // The rolled rim.
  const rim = ctx.createLinearGradient(-T, -T, T, T);
  rim.addColorStop(0, "#d4d8dc");
  rim.addColorStop(0.3, "#9da3a9");
  rim.addColorStop(0.62, "#6c7278");
  rim.addColorStop(1, "#3e4348");
  ctx.beginPath();
  ctx.arc(0, 0, T, 0, Math.PI * 2);
  ctx.fillStyle = rim;
  ctx.fill();
  // The wall, in shadow on the upper left (the light comes over it).
  const wall = ctx.createLinearGradient(-T, -T, T, T);
  wall.addColorStop(0, "#2f3338");
  wall.addColorStop(0.5, "#5a6066");
  wall.addColorStop(1, "#a9afb5");
  ctx.beginPath();
  ctx.arc(0, 0, T * 0.94, 0, Math.PI * 2);
  ctx.fillStyle = wall;
  ctx.fill();
  // The floor: brushed in circles, darker toward the lit wall's shadow.
  const floorR = T * 0.885;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, floorR, 0, Math.PI * 2);
  ctx.clip();
  const floor = ctx.createLinearGradient(-T, -T, T, T);
  floor.addColorStop(0, "#4b5056");
  floor.addColorStop(0.45, "#7b8187");
  floor.addColorStop(1, "#8f959b");
  ctx.fillStyle = floor;
  ctx.fillRect(-T, -T, T * 2, T * 2);
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 26; i++) {
    const r = floorR * (0.3 + 0.7 * rand());
    const a = rand() * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, a, a + 0.5 + rand() * 1.6);
    ctx.strokeStyle = rand() < 0.5 ? "rgba(255, 255, 255, 0.07)" : "rgba(0, 0, 0, 0.09)";
    ctx.stroke();
  }
  // Scuffs and scratches from years of use.
  for (let i = 0; i < 34; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * floorR;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const l = T * (0.03 + rand() * 0.14);
    const t = rand() * Math.PI;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l);
    ctx.strokeStyle = rand() < 0.6 ? "rgba(225, 230, 235, 0.16)" : "rgba(20, 22, 25, 0.2)";
    ctx.lineWidth = 0.5 + rand() * 0.6;
    ctx.stroke();
  }
  // The wall's shadow on the floor.
  const inner = ctx.createRadialGradient(T * 0.1, T * 0.1, floorR * 0.72, 0, 0, floorR * 1.02);
  inner.addColorStop(0, "rgba(0, 0, 0, 0)");
  inner.addColorStop(1, "rgba(0, 0, 0, 0.42)");
  ctx.fillStyle = inner;
  ctx.fillRect(-T, -T, T * 2, T * 2);
  ctx.restore();
  // Rim highlights and a couple of dents.
  ctx.beginPath();
  ctx.arc(0, 0, T * 0.972, Math.PI * 0.95, Math.PI * 1.62);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
  ctx.lineWidth = Math.max(1, T * 0.014);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, T * 0.972, Math.PI * 0.1, Math.PI * 0.42);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = rand() * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * T * 0.97, Math.sin(a) * T * 0.97, T * 0.03, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(30, 33, 37, 0.35)";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, T - 0.5, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(15, 17, 20, 0.6)";
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** The candy's shadow on the tin floor (drawn under the candy, so it stays when the candy lifts). */
export function paintCandyShadow(ctx: Ctx, R: number): void {
  const g = ctx.createRadialGradient(R * 0.045, R * 0.06, R * 0.86, R * 0.045, R * 0.06, R * 1.1);
  g.addColorStop(0, "rgba(0, 0, 0, 0.5)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(-R * 1.2, -R * 1.2, R * 2.4, R * 2.4);
}

/**
 * The needle: a plain sewing needle. Drawn pointing LEFT with its tip at
 * (pad, h / 2); `len` px long. Returns the tip position in the canvas.
 */
export function paintNeedle(ctx: Ctx, len: number, pad: number, h: number): Pt {
  const y = h / 2;
  const w = Math.max(1.6, len * 0.02);
  // Shadow.
  ctx.beginPath();
  ctx.moveTo(pad + 2, y + 2.5);
  ctx.lineTo(pad + len, y + 2.5 + w);
  ctx.strokeStyle = "rgba(0, 0, 0, 0.32)";
  ctx.lineWidth = w * 1.5;
  ctx.lineCap = "round";
  ctx.stroke();
  // The shaft: a long taper to the point.
  const g = ctx.createLinearGradient(0, y - w, 0, y + w);
  g.addColorStop(0, "#f3f5f7");
  g.addColorStop(0.45, "#aab0b6");
  g.addColorStop(1, "#4d5257");
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(pad + len * 0.3, y - w);
  ctx.lineTo(pad + len - w * 1.6, y - w * 1.15);
  ctx.quadraticCurveTo(pad + len + w * 0.4, y, pad + len - w * 1.6, y + w * 1.15);
  ctx.lineTo(pad + len * 0.3, y + w);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  // The eye.
  ctx.beginPath();
  ctx.ellipse(pad + len - w * 4.2, y, w * 2.3, w * 0.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#1b1e21";
  ctx.fill();
  // A little tarnish near the eye.
  ctx.fillStyle = "rgba(92, 70, 40, 0.3)";
  ctx.fillRect(pad + len * 0.72, y - w, len * 0.1, w * 2);
  return { x: pad, y };
}
