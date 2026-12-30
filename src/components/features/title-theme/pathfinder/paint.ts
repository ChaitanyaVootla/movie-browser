/** The hand-made parts round the lander: two lettered cards on tent poles, shadows on the sand, the sand line that buries it. */
import { createRng } from "../kit";

type Stroke = readonly (readonly [number, number])[];
/** Our own paint-pen letters, each stroke a few points in a 1 x 1.3 box. */
const LETTERS: Record<string, readonly Stroke[]> = {
  Y: [[[0.04, 0.02], [0.2, 0.3], [0.47, 0.66]], [[0.95, -0.03], [0.7, 0.36], [0.46, 0.7], [0.43, 1.0], [0.45, 1.32]]],
  E: [[[0.12, 0.0], [0.09, 0.5], [0.1, 1.27]], [[0.08, 0.03], [0.5, 0.0], [0.88, 0.02]], [[0.1, 0.62], [0.42, 0.6], [0.72, 0.62]], [[0.08, 1.27], [0.5, 1.29], [0.93, 1.23]]],
  S: [[[0.86, 0.14], [0.58, -0.03], [0.22, 0.08], [0.15, 0.36], [0.42, 0.58], [0.76, 0.78], [0.82, 1.08], [0.52, 1.31], [0.18, 1.26], [0.05, 1.08]]],
  N: [[[0.12, 1.3], [0.1, 0.6], [0.14, 0.02]], [[0.13, 0.0], [0.45, 0.6], [0.85, 1.26]], [[0.86, 1.3], [0.89, 0.7], [0.87, -0.03]]],
  O: [[[0.56, -0.02], [0.2, 0.12], [0.06, 0.62], [0.2, 1.16], [0.52, 1.31], [0.86, 1.08], [0.95, 0.58], [0.8, 0.12], [0.5, -0.03]]],
};

function letter(ctx: CanvasRenderingContext2D, strokes: readonly Stroke[], x: number, y: number, w: number, pen: number, rng: () => number): void {
  ctx.lineCap = ctx.lineJoin = "round";
  for (const s of strokes)
    for (let pass = 0; pass < 3; pass++) {
      // Gone over more than once with a pen that was running dry.
      const [jx, jy] = [(rng() - 0.5) * pen * 0.55, (rng() - 0.5) * pen * 0.55];
      ctx.lineWidth = pen * (0.72 + 0.3 * rng());
      ctx.globalAlpha = 0.62 + 0.25 * rng();
      ctx.beginPath();
      ctx.moveTo(x + s[0][0] * w + jx, y + s[0][1] * w + jy);
      for (let i = 1; i < s.length - 1; i++) ctx.quadraticCurveTo(x + s[i][0] * w + jx, y + s[i][1] * w + jy, x + ((s[i][0] + s[i + 1][0]) / 2) * w + jx, y + ((s[i][1] + s[i + 1][1]) / 2) * w + jy);
      const e = s[s.length - 1];
      ctx.lineTo(x + e[0] * w + jx, y + e[1] * w + jy);
      ctx.stroke();
    }
  ctx.globalAlpha = 1;
}

export interface Card {
  text: string;
  /** Foot of its pole in the sand. */
  x: number;
  y: number;
  /** Board width; it is 0.72 as tall. */
  w: number;
  pole: number;
  /** Turned toward the lander: -1..1, and how it leans, radians. */
  turn: number;
  lean: number;
  seed: number;
}
/** A piece of white hab panel, lettered by hand, taped to a tent pole. */
export function paintCard(ctx: CanvasRenderingContext2D, c: Card): void {
  const rng = createRng(c.seed);
  const h = c.w * 0.72;
  shadow(ctx, c.x + c.w * 0.42, c.y + c.w * 0.03, c.w * 0.62, 0.34);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.lean);
  const pole = ctx.createLinearGradient(-1.4, 0, 1.6, 0);
  pole.addColorStop(0, "#c9b7a0");
  pole.addColorStop(0.5, "#8a7663");
  pole.addColorStop(1, "#3e3028");
  ctx.fillStyle = pole;
  ctx.fillRect(-c.w * 0.025, -c.pole - h * 0.4, c.w * 0.05, c.pole + h * 0.4 + 2);
  // The board, foreshortened as it faces the camera head.
  const k = 1 - 0.3 * Math.abs(c.turn);
  ctx.translate(0, -c.pole - h / 2);
  ctx.transform(k, 0.17 * c.turn, 0, 1, 0, 0);
  const [L, T] = [-c.w / 2, -h / 2];
  const edge = c.w * 0.028;
  ctx.fillStyle = "#6f5c4c";
  ctx.fillRect(L + edge * (c.turn < 0 ? 1.1 : -0.4), T + edge * 0.9, c.w, h);
  const face = ctx.createLinearGradient(L, T, L + c.w, T + h);
  face.addColorStop(0, "#efe2cf");
  face.addColorStop(0.55, "#d9c6ae");
  face.addColorStop(1, "#b2947a");
  ctx.beginPath();
  ctx.moveTo(L + 0.6, T);
  ctx.lineTo(L + c.w * 0.86, T + 0.3);
  ctx.lineTo(L + c.w, T + h * 0.13); // a corner snapped off
  ctx.lineTo(L + c.w - 0.4, T + h);
  ctx.lineTo(L, T + h - 0.5);
  ctx.closePath();
  ctx.fillStyle = face;
  ctx.fill();
  ctx.clip();
  // Dust: fine everywhere, thick along the bottom edge where the wind drops it.
  for (let i = 0; i < 520; i++) {
    const y = 1 - rng() ** 2.2;
    ctx.fillStyle = `rgba(${150 + 40 * rng()},${86 + 26 * rng()},${54 + 20 * rng()},${(0.08 + 0.4 * rng() * y).toFixed(2)})`;
    const r = 0.25 + 0.55 * rng();
    ctx.fillRect(L + c.w * rng(), T + h * y, r, r);
  }
  const low = ctx.createLinearGradient(0, T + h * 0.62, 0, T + h);
  low.addColorStop(0, "rgba(168,98,62,0)");
  low.addColorStop(1, "rgba(158,90,56,0.55)");
  ctx.fillStyle = low;
  ctx.fillRect(L, T, c.w, h);
  ctx.strokeStyle = "#1b1412";
  const lw = (c.w * 0.74) / (c.text.length * 1.2);
  const size = Math.min(lw, h * 0.46);
  const wide = size * 1.24 * c.text.length - size * 0.24;
  for (let i = 0; i < c.text.length; i++) letter(ctx, LETTERS[c.text[i]] ?? [], -wide / 2 + i * size * 1.24, T + h * 0.5 - size * 0.66 + (rng() - 0.5) * size * 0.16, size, c.w * 0.068, rng);
  // Tape over the pole.
  ctx.fillStyle = "rgba(120,112,104,0.55)";
  ctx.fillRect(-c.w * 0.09, T, c.w * 0.18, h * 0.09);
  ctx.fillRect(-c.w * 0.1, T + h * 0.89, c.w * 0.2, h * 0.09);
  ctx.restore();
}

/** A soft shadow lying on the sand, falling to the right (the sun is up on the left). */
export function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, 0.03, 0, 0.16, 0, 0);
  const g = ctx.createRadialGradient(-r * 0.25, 0, 0, 0, 0, r);
  g.addColorStop(0, `rgba(38,16,8,${alpha})`);
  g.addColorStop(0.45, `rgba(44,19,10,${alpha * 0.6})`);
  g.addColorStop(1, "rgba(50,22,12,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, 7);
  ctx.fill();
  ctx.restore();
}

/** Height of the drift at share `u` (0..1) of the width, in shares of the unit: higher on the windward right. */
export const drift = (u: number): number => 0.035 * Math.sin(u * 9.4 + 0.6) + 0.022 * Math.sin(u * 23 + 2) + 0.075 * Math.exp(-(((u - 0.72) / 0.12) ** 2)) + 0.05 * Math.exp(-(((u - 0.24) / 0.1) ** 2));

/** The mask that lets the picture's own sand bury the lander's foot: opaque above the drift, gone below it, grainy at the line. */
export function paintSandMask(ctx: CanvasRenderingContext2D, w: number, h: number, floor: number, unit: number): void {
  const rng = createRng(1997);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "destination-out";
  for (let x = 0; x < w; x += 0.5) {
    const y = floor - drift(x / w) * unit + (rng() - 0.5) * 0.9;
    const g = 1.2 + 2 * rng();
    ctx.globalAlpha = 0.45;
    ctx.fillRect(x, y - g, 0.6, h);
    ctx.globalAlpha = 1;
    ctx.fillRect(x, y, 0.6, h);
  }
  ctx.globalCompositeOperation = "source-over";
}

/** In front of the lander: the drift's lit crest, grains and a few stones, so the sand has a surface where it meets the metal. */
export function paintSand(ctx: CanvasRenderingContext2D, w: number, floor: number, unit: number): void {
  const rng = createRng(4);
  for (let i = 0; i < 900; i++) {
    const u = 0.1 + 0.8 * rng();
    const fade = Math.min(1, Math.min(u - 0.1, 0.9 - u) * 7);
    const y = floor - drift(u) * unit + rng() ** 2 * unit * 0.24;
    const light = rng() < 0.45;
    ctx.fillStyle = light ? `rgba(255,214,176,${(0.34 * fade * rng()).toFixed(3)})` : `rgba(64,28,16,${(0.42 * fade * rng()).toFixed(3)})`;
    const r = 0.4 + 0.7 * rng();
    ctx.fillRect(u * w, y, r * 1.5, r * 0.8);
  }
  // Broken stones, half sunk: a dark side, a lit face, a flat bottom.
  for (let i = 0; i < 11; i++) {
    const u = 0.14 + 0.72 * rng();
    const y = floor - drift(u) * unit + unit * (0.06 + 0.2 * rng());
    const r = unit * (0.008 + 0.022 * rng() ** 2);
    shadow(ctx, u * w + r * 1.4, y + r * 0.1, r * 2.8, 0.34);
    const top = Array.from({ length: 5 }, (_, k) => [(-1.5 + 0.75 * k + (rng() - 0.5) * 0.4) * r, -(Math.sin(((k + 0.6) / 5.2) * Math.PI) * (0.8 + 0.5 * rng())) * r] as const);
    for (const [color, sx, sy] of [["rgb(98,62,46)", 1, 1], ["rgb(176,124,96)", 0.62, 0.86]] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(u * w - 1.6 * r, y);
      for (const [px, py] of top) ctx.lineTo(u * w + (px + 1.6 * r) * sx - 1.6 * r, y + py * sy);
      ctx.lineTo(u * w + 1.6 * r * (sx * 2 - 1), y);
      ctx.fill();
    }
  }
}

/** A low sheet of dust the wind drags over the sand: long streaks, thin at both ends. */
export function paintWisp(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const rng = createRng(77);
  for (let i = 0; i < 90; i++) {
    const [x, y, l, t] = [w * (0.08 + 0.7 * rng()), h * (0.25 + 0.65 * rng() ** 0.6), w * (0.08 + 0.26 * rng()), h * (0.03 + 0.1 * rng())];
    ctx.save();
    ctx.translate(x + l / 2, y);
    ctx.scale(1, t / l);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, l / 2);
    g.addColorStop(0, "rgba(226,160,118,0.10)");
    g.addColorStop(1, "rgba(214,146,104,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, l / 2, 0, 7);
    ctx.fill();
    ctx.restore();
  }
}
