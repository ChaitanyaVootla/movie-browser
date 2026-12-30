/**
 * The painted wheat: eight tall strips (six bearded ears with their stems, a dry leaf, a thin weed),
 * straight up; the shader bends them. Red is how much light a spot takes (0 shadow, 1 full light, from
 * the right as in the still), green marks the beard, which glows when the sun is low. Painted once.
 */
import { between, createRng, type Rng } from "../kit";
import { PAINTED_ONCE } from "../kit/link";
import { EARS, LEAF, STEM } from "./stand";

export const CELL = { w: 128, h: 768 } as const;
export const LOOKS = 8;
/** The ear with its beard fills this much of the strip, from the top. */
const HEAD = CELL.h / STEM;

const ink = (light: number, beard = 0) => `rgb(${Math.round(255 * Math.min(1, Math.max(0, light)))} ${Math.round(255 * beard)} 0)`;

function stem(ctx: CanvasRenderingContext2D, rng: Rng, from: number, width: number): void {
  const x = CELL.w / 2;
  const wander = between(rng, -3, 3);
  // Shadow side, straw, a lit edge on the right; it is lost in the field further down.
  for (const [dx, w, light] of [[0, width, 0.3], [0.25, width * 0.66, 0.52], [width * 0.24, width * 0.3, 0.86]] as const) {
    ctx.strokeStyle = ink(light);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x + dx, from);
    ctx.quadraticCurveTo(x + wander + dx, (from + CELL.h) / 2, x + dx, CELL.h);
    ctx.stroke();
  }
}

function blade(ctx: CanvasRenderingContext2D, rng: Rng, y: number, side: 1 | -1, length: number): void {
  const x = CELL.w / 2;
  const out = Math.min(52, length * 0.42);
  for (const [w, light] of [[5, 0.24], [3, 0.5], [1.4, side > 0 ? 0.85 : 0.55]] as const) {
    ctx.strokeStyle = ink(light);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + side * out * 0.2, y - length * 0.7, x + side * out * 0.75, y - length, x + side * out, y - length * between(rng, 0.3, 0.75));
    ctx.stroke();
  }
}

function ear(ctx: CanvasRenderingContext2D, rng: Rng, look: number): void {
  const x = CELL.w / 2;
  const foot = HEAD;
  const body = HEAD * between(rng, 0.36, 0.46);
  const wide = body * between(rng, 0.17, 0.22);
  const open = [0.9, 1.15, 0.7, 1.3, 1, 0.82][look] ?? 1;
  stem(ctx, rng, foot - 8, 6.5);
  if (look % 2 === 0) blade(ctx, rng, between(rng, foot + 150, foot + 260), look % 4 ? 1 : -1, between(rng, 90, 150));
  const n = 12;
  // Bristles leave the ear all along it and open like a brush, the lowest ones widest.
  const beard = (light: number, count: number, width: number) => {
    for (let i = 0; i < count; i++) {
      const t = rng();
      const u = between(rng, -1, 1);
      const y0 = foot - body * (0.08 + 0.9 * t);
      const x0 = x + u * wide * 0.5 * (1 - 0.5 * t);
      const tip = 8 + (1 - t) * between(rng, 26, 120) + between(rng, 0, 60) * rng();
      const len = y0 - tip;
      const xe = Math.min(CELL.w - 6, Math.max(6, x0 + (u * 0.16 * open + between(rng, -0.045, 0.045)) * len));
      const lit = light * between(rng, 0.6, 1.15) * (0.84 + 0.2 * u);
      // Thick at the ear, a hair at the tip.
      for (const [part, w] of [[1, 0.62], [0.55, 1]] as const) {
        ctx.strokeStyle = ink(lit, 1);
        ctx.lineWidth = width * w;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        const [mx, my] = [x0 + (xe - x0) * 0.36, y0 - len * 0.55];
        const q = (p0: number, p1: number, p2: number) => (1 - part) ** 2 * p0 + 2 * (1 - part) * part * p1 + part * part * p2;
        ctx.quadraticCurveTo(x0 + (mx - x0) * part, y0 + (my - y0) * part, q(x0, mx, xe), q(y0, my, tip));
        ctx.stroke();
      }
    }
  };
  beard(0.36, 30, 2.4);
  for (let i = 0; i < n * 2; i++) {
    const t = Math.floor(i / 2) / (n - 1);
    const side = i % 2 ? 1 : -1;
    const taper = Math.sin(Math.PI * (0.16 + 0.74 * t)) * 0.7 + 0.42;
    const cx = x + side * wide * 0.29 * taper + between(rng, -1, 1);
    const cy = foot - body * (0.03 + 0.93 * t) - (side > 0 ? body * 0.035 : 0);
    const [rx, ry] = [wide * 0.33 * taper, body * between(rng, 0.074, 0.09)];
    const tilt = side * between(rng, 0.24, 0.46);
    const lit = side > 0 ? 1 : 0.7;
    for (const [dx, dy, k, light] of [[0, 0, 1.1, 0.24], [0.1, -0.05, 0.9, 0.5 * lit], [0.3, -0.18, 0.55, 0.78 * lit], [0.42, -0.26, 0.26, lit]] as const) {
      ctx.fillStyle = ink(light * between(rng, 0.88, 1.08));
      ctx.beginPath();
      ctx.ellipse(cx + dx * rx, cy + dy * ry, rx * k, ry * k, tilt, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  beard(0.72, 26, 1.9);
  beard(1.05, 11, 1.7);
}

/** A dry leaf: broad at the foot, torn and thin at its end. */
function leaf(ctx: CanvasRenderingContext2D, rng: Rng): void {
  const x = CELL.w / 2;
  for (const [k, dx, light] of [[1, 0, 0.26], [0.74, 1.5, 0.5], [0.26, 5, 0.92]] as const) {
    ctx.fillStyle = ink(light);
    ctx.beginPath();
    ctx.moveTo(x + dx, 10);
    for (let y = 10; y <= CELL.h; y += 24) ctx.lineTo(x + dx + k * (2 + 9 * Math.sin((Math.min(1, y / 560) * Math.PI) / 2) + between(rng, -1, 1)), y);
    for (let y = CELL.h; y >= 10; y -= 24) ctx.lineTo(x + dx - k * (2 + 9 * Math.sin((Math.min(1, y / 560) * Math.PI) / 2) + between(rng, -1, 1)), y);
    ctx.fill();
  }
}

/** The pale weed that stands between the wheat in the still: a bare stalk and a few small heads. */
function weed(ctx: CanvasRenderingContext2D, rng: Rng): void {
  stem(ctx, rng, 60, 4);
  for (let i = 0; i < 9; i++) {
    const y = 26 + i * 21;
    const side = i % 2 ? 1 : -1;
    const dx = side * between(rng, 5, 16);
    ctx.strokeStyle = ink(0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(CELL.w / 2, y + 30);
    ctx.lineTo(CELL.w / 2 + dx, y);
    ctx.stroke();
    for (const [k, light] of [[1, 0.5], [0.6, 1]] as const) {
      ctx.fillStyle = ink(light);
      ctx.beginPath();
      ctx.ellipse(CELL.w / 2 + dx + k, y - 2, 6 * k, 11 * k, side * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** One strip; call it once per look, a few milliseconds each. */
export function paintLook(look: number): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = CELL.w;
  canvas.height = CELL.h;
  const ctx = canvas.getContext("2d", PAINTED_ONCE);
  if (!ctx) return null;
  const rng = createRng(4100 + look * 97);
  ctx.lineCap = "round";
  if (look < EARS) ear(ctx, rng, look);
  else if (look === LEAF) leaf(ctx, rng);
  else weed(ctx, rng);
  // It goes under in the field towards its root.
  ctx.globalCompositeOperation = "destination-out";
  const fade = ctx.createLinearGradient(0, HEAD * 1.25, 0, CELL.h);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(0.55, "rgba(0,0,0,.55)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, CELL.w, CELL.h);
  return canvas;
}
