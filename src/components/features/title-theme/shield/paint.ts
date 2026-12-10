/**
 * Painting the shield. Our own drawing: a spun-metal dish with three painted
 * rings and a star on a disc, the paint scraped back to metal at the rim and
 * scratched everywhere; bare metal and two leather straps behind.
 *
 * The two faces are painted once into square sprites (`paintFace`). A frame
 * draws a sprite through the pose's transform in a few rings, each a little
 * further along the dish's axis, so the dish has depth when it turns
 * (`drawShield`), then shades it by how it faces the light.
 */

import { createRng, type Rng } from "../kit/rng";
import type { View } from "./pose";

type Ctx = CanvasRenderingContext2D;

/** Ring edges (shares of the radius), outside in: red, bare metal, red, the star's disc. */
export const RINGS = [1, 0.795, 0.6, 0.405] as const;
/** The dish's depth at its centre, in radii. */
export const DOME = 0.2;
const TAU = Math.PI * 2;

const RED = ["#a5231c", "#8a1a16", "#701210"];
const BLUE = ["#27477f", "#1d3766", "#152a52"];
const STEEL = ["#c2c7cc", "#9da3aa", "#7b8189"];

function ringFill(ctx: Ctx, r0: number, r1: number, colors: string[], R: number): void {
  const g = ctx.createRadialGradient(0, 0, r1 * R, 0, 0, r0 * R);
  g.addColorStop(0, colors[1]);
  g.addColorStop(0.5, colors[0]);
  g.addColorStop(1, colors[2]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r0 * R, 0, TAU);
  ctx.arc(0, 0, r1 * R, 0, TAU, true);
  ctx.fill();
}

function star(ctx: Ctx, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.382 : r;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
}

/** Lathe marks: fine circles, light and dark, all the way out. */
function turned(ctx: Ctx, R: number, rand: Rng, strength: number): void {
  const n = Math.round(R * 0.9);
  for (let i = 0; i < n; i++) {
    const r = (0.03 + 0.97 * rand()) * R;
    const a0 = rand() * TAU;
    ctx.strokeStyle = rand() < 0.5 ? `rgba(255,255,255,${(0.05 + rand() * 0.1) * strength})` : `rgba(0,0,0,${(0.05 + rand() * 0.12) * strength})`;
    ctx.lineWidth = Math.max(0.35, R * 0.004 * (0.5 + rand()));
    ctx.beginPath();
    ctx.arc(0, 0, r, a0, a0 + 0.6 + rand() * 4.5);
    ctx.stroke();
  }
}

/** The bow-tie sheen of spun metal: two bright wedges, two dark, turning with `angle`. */
function sheen(ctx: Ctx, R: number, angle: number, bright: number, dark: number): void {
  if (typeof ctx.createConicGradient !== "function") return;
  const g = ctx.createConicGradient(angle, 0, 0);
  const w = (a: number) => `rgba(255,255,255,${a})`;
  const k = (a: number) => `rgba(0,0,0,${a})`;
  g.addColorStop(0, w(bright));
  g.addColorStop(0.06, w(bright * 0.35));
  g.addColorStop(0.17, k(dark * 0.6));
  g.addColorStop(0.25, k(dark));
  g.addColorStop(0.34, k(dark * 0.5));
  g.addColorStop(0.45, w(bright * 0.45));
  g.addColorStop(0.5, w(bright * 0.8));
  g.addColorStop(0.56, w(bright * 0.3));
  g.addColorStop(0.68, k(dark * 0.7));
  g.addColorStop(0.75, k(dark));
  g.addColorStop(0.84, k(dark * 0.5));
  g.addColorStop(0.95, w(bright * 0.4));
  g.addColorStop(1, w(bright));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.fill();
}

/** Scratches: thin lines through the paint down to the metal. */
function scratches(ctx: Ctx, R: number, rand: Rng, count: number): void {
  ctx.lineCap = "round";
  for (let i = 0; i < count; i++) {
    const a = rand() * TAU;
    const r = Math.sqrt(rand()) * R * 0.95;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    const dir = rand() * TAU;
    const len = R * (i < 7 ? 0.25 + rand() * 0.45 : 0.04 + rand() * rand() * 0.5);
    const bend = (rand() - 0.5) * len * 0.3;
    // A few are deep gouges; most are hairlines.
    const deep = i < 7;
    ctx.strokeStyle = `rgba(214, 219, 224, ${deep ? 0.75 : 0.2 + rand() * 0.5})`;
    ctx.lineWidth = Math.max(deep ? 1 : 0.5, R * (deep ? 0.013 : 0.0045) * (0.6 + rand() * 0.9));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(dir) * len * 0.5 - Math.sin(dir) * bend, y + Math.sin(dir) * len * 0.5 + Math.cos(dir) * bend, x + Math.cos(dir) * len, y + Math.sin(dir) * len);
    ctx.stroke();
    // The scratch's shadow side.
    ctx.strokeStyle = "rgba(0,0,0,0.22)";
    ctx.lineWidth *= 0.7;
    ctx.beginPath();
    ctx.moveTo(x + 0.6, y + 0.8);
    ctx.lineTo(x + Math.cos(dir) * len + 0.6, y + Math.sin(dir) * len + 0.8);
    ctx.stroke();
  }
}

/** Paint scraped off round the rim (and where the rings meet): ragged patches of bare metal. */
function chips(ctx: Ctx, R: number, rand: Rng): void {
  for (let i = 0; i < 150; i++) {
    const a = rand() * TAU;
    // Most of the wear is on the outer few percent; some bites reach further in.
    const depth = rand() < 0.88 ? rand() * 0.04 : 0.03 + rand() * rand() * 0.13;
    const r = (1 - depth) * R;
    const size = Math.max(0.9, R * (0.008 + rand() * rand() * 0.03));
    ctx.fillStyle = rand() < 0.7 ? `rgba(168, 174, 181, ${0.45 + rand() * 0.4})` : `rgba(84, 76, 70, ${0.4 + rand() * 0.4})`;
    ctx.beginPath();
    const pts = 5 + Math.floor(rand() * 4);
    for (let k = 0; k < pts; k++) {
      const t = (k / pts) * TAU;
      const rr = size * (0.5 + rand() * 0.9);
      // Wider along the rim than across it.
      const px = Math.cos(a) * r + (-Math.sin(a) * Math.cos(t) * 2.4 + Math.cos(a) * Math.sin(t)) * rr;
      const py = Math.sin(a) * r + (Math.cos(a) * Math.cos(t) * 2.4 + Math.sin(a) * Math.sin(t)) * rr;
      ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  // Rub marks along the ring joints.
  for (const edge of [RINGS[1], RINGS[2], RINGS[3]]) {
    for (let i = 0; i < 26; i++) {
      const a = rand() * TAU;
      ctx.strokeStyle = `rgba(200, 205, 210, ${0.25 + rand() * 0.4})`;
      ctx.lineWidth = Math.max(0.5, R * (0.004 + rand() * 0.008));
      ctx.beginPath();
      ctx.arc(0, 0, edge * R + (rand() - 0.5) * R * 0.012, a, a + 0.03 + rand() * 0.16);
      ctx.stroke();
    }
  }
}

/** Dents: a dark crescent and a light one. */
function dents(ctx: Ctx, R: number, rand: Rng, count: number): void {
  for (let i = 0; i < count; i++) {
    const a = rand() * TAU;
    const r = (0.15 + rand() * 0.75) * R;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    const s = R * (0.018 + rand() * 0.022);
    const g = ctx.createRadialGradient(x - s * 0.25, y - s * 0.25, 0, x, y, s);
    g.addColorStop(0, "rgba(0,0,0,0.42)");
    g.addColorStop(0.6, "rgba(0,0,0,0.12)");
    g.addColorStop(0.85, "rgba(255,255,255,0.28)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, TAU);
    ctx.fill();
  }
}

/**
 * One face into a square sprite of side 2R (context in sprite px, any scale applied by the caller).
 * The sprite's centre is the disc's centre.
 */
export function paintFace(ctx: Ctx, R: number, face: "front" | "back", seed: number): void {
  const rand = createRng(seed + (face === "front" ? 0 : 977));
  ctx.save();
  ctx.translate(R, R);
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.clip();
  if (face === "front") {
    ringFill(ctx, RINGS[0], RINGS[1], RED, R);
    ringFill(ctx, RINGS[1], RINGS[2], STEEL, R);
    ringFill(ctx, RINGS[2], RINGS[3], RED, R);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, RINGS[3] * R);
    g.addColorStop(0, BLUE[0]);
    g.addColorStop(1, BLUE[2]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, RINGS[3] * R + 0.5, 0, TAU);
    ctx.fill();
    star(ctx, RINGS[3] * R * 0.97);
    const sg = ctx.createLinearGradient(-R * 0.4, -R * 0.4, R * 0.4, R * 0.4);
    sg.addColorStop(0, "#e2e5e8");
    sg.addColorStop(0.5, "#b4bac0");
    sg.addColorStop(1, "#8f959c");
    ctx.fillStyle = sg;
    ctx.fill();
    // The joints between the rings: a fine dark groove.
    ctx.strokeStyle = "rgba(0,0,0,0.38)";
    ctx.lineWidth = Math.max(0.6, R * 0.008);
    for (const edge of [RINGS[1], RINGS[2], RINGS[3]]) {
      ctx.beginPath();
      ctx.arc(0, 0, edge * R, 0, TAU);
      ctx.stroke();
    }
    turned(ctx, R, rand, 1);
    sheen(ctx, R, -0.95, 0.22, 0.3);
    // Years of being set down on its edge: the outer paint rubbed thin all round, unevenly.
    for (let i = 0; i < 46; i++) {
      const a0 = rand() * TAU;
      ctx.strokeStyle = `rgba(150, 156, 163, ${0.22 + rand() * 0.4})`;
      ctx.lineWidth = Math.max(0.8, R * (0.008 + rand() * 0.03));
      ctx.beginPath();
      ctx.arc(0, 0, R * (0.955 + rand() * 0.035), a0, a0 + 0.08 + rand() * 0.5);
      ctx.stroke();
    }
    chips(ctx, R, rand);
    scratches(ctx, R, rand, Math.round(46 + R * 0.25));
    dents(ctx, R, rand, 5);
    // Grime: thin dark dust low on the face and in the grooves.
    const grime = ctx.createLinearGradient(0, -R, 0, R);
    grime.addColorStop(0, "rgba(30, 22, 14, 0)");
    grime.addColorStop(0.55, "rgba(30, 22, 14, 0.05)");
    grime.addColorStop(1, "rgba(30, 22, 14, 0.34)");
    ctx.fillStyle = grime;
    ctx.fillRect(-R, -R, 2 * R, 2 * R);
    for (let i = 0; i < 70; i++) {
      const a = rand() * TAU;
      const r = Math.sqrt(rand()) * R;
      ctx.fillStyle = `rgba(24, 16, 10, ${0.04 + rand() * 0.1})`;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, Math.sin(a) * r, R * (0.02 + rand() * 0.09), 0, TAU);
      ctx.fill();
    }
  } else {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, "#6f757c");
    g.addColorStop(0.7, "#8c9299");
    g.addColorStop(1, "#b3b8be");
    ctx.fillStyle = g;
    ctx.fillRect(-R, -R, 2 * R, 2 * R);
    turned(ctx, R, rand, 1.5);
    sheen(ctx, R, 0.7, 0.26, 0.34);
    // Two leather straps across, bolted at their ends.
    for (const y of [-0.2, 0.26]) {
      const half = Math.sqrt(1 - y * y) * 0.78 * R;
      const hgt = R * 0.15;
      const lg = ctx.createLinearGradient(0, y * R - hgt / 2, 0, y * R + hgt / 2);
      lg.addColorStop(0, "#6d4a2c");
      lg.addColorStop(0.45, "#55371f");
      lg.addColorStop(1, "#382312");
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.roundRect(-half, y * R - hgt / 2, half * 2, hgt, hgt * 0.22);
      ctx.fill();
      ctx.strokeStyle = "rgba(226, 190, 140, 0.4)";
      ctx.lineWidth = Math.max(0.5, R * 0.006);
      ctx.setLineDash([R * 0.03, R * 0.024]);
      ctx.beginPath();
      ctx.moveTo(-half * 0.94, y * R - hgt * 0.32);
      ctx.lineTo(half * 0.94, y * R - hgt * 0.32);
      ctx.moveTo(-half * 0.94, y * R + hgt * 0.32);
      ctx.lineTo(half * 0.94, y * R + hgt * 0.32);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const sx of [-1, 1]) {
        const bx = sx * half * 0.9;
        const bg = ctx.createRadialGradient(bx - R * 0.008, y * R - R * 0.008, 0, bx, y * R, R * 0.032);
        bg.addColorStop(0, "#e8ebee");
        bg.addColorStop(1, "#5d6369");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(bx, y * R, R * 0.032, 0, TAU);
        ctx.fill();
      }
    }
    scratches(ctx, R, rand, 30);
  }
  // The rolled edge.
  ctx.strokeStyle = "rgba(0,0,0,0.5)";
  ctx.lineWidth = Math.max(1, R * 0.022);
  ctx.beginPath();
  ctx.arc(0, 0, R - ctx.lineWidth / 2, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = "rgba(235, 238, 241, 0.55)";
  ctx.lineWidth = Math.max(0.6, R * 0.008);
  ctx.beginPath();
  ctx.arc(0, 0, R - R * 0.014, -2.6, -0.5);
  ctx.stroke();
  ctx.restore();
}

export interface Sprites {
  front: CanvasImageSource;
  back: CanvasImageSource;
  /** Sprite px per unit radius * 2 (the sprite's side). */
  side: number;
}

/** Depth slices of the dish: [radius share, height share of DOME], rim first. */
const SLICES: readonly [number, number][] = [
  [1, 0],
  [0.93, 0.135],
  [0.85, 0.28],
  [0.76, 0.42],
  [0.66, 0.565],
  [0.55, 0.7],
  [0.43, 0.815],
  [0.3, 0.91],
  [0.17, 0.97],
  [0.07, 0.995],
];

/**
 * The shield at (x, y) = its contact point with the ledge, radius R, in the given view.
 * `light` is where the light comes from on screen (unit-ish vector, y down) for the glint.
 */
export function drawShield(ctx: Ctx, sprites: Sprites, view: View, x: number, y: number, R: number, light: { x: number; y: number }): void {
  const front = view.nz >= 0;
  const cx = x + view.cx * R;
  const cy = y + view.cy * R;
  const img = front ? sprites.front : sprites.back;
  const k = R / (sprites.side / 2);
  // The back is the front seen from behind: mirrored left to right.
  const ax = front ? view.a : -view.a;
  const bx = front ? view.b : -view.b;
  const half = sprites.side / 2;
  ctx.save();
  // The rim's thickness: the same outline a little behind, in dark metal.
  const t = 0.035 * R * (front ? -1 : 1);
  ctx.setTransform(ctx.getTransform().multiply(new DOMMatrix([ax * k, bx * k, view.c * k, view.d * k, cx + view.nx * t, cy + view.ny * t])));
  ctx.fillStyle = "#4c5157";
  ctx.beginPath();
  ctx.arc(0, 0, half, 0, TAU);
  ctx.fill();
  ctx.restore();
  // The dish: front = it bulges toward the viewer (centre last); back = a bowl (centre pushed away).
  for (let i = 0; i < SLICES.length; i++) {
    const [r, h] = SLICES[i];
    const off = h * DOME * R;
    ctx.save();
    ctx.setTransform(ctx.getTransform().multiply(new DOMMatrix([ax * k, bx * k, view.c * k, view.d * k, cx + view.nx * off, cy + view.ny * off])));
    ctx.beginPath();
    ctx.arc(0, 0, half * r, 0, TAU);
    ctx.clip();
    ctx.drawImage(img, -half, -half);
    ctx.restore();
  }
  // Shade by how it faces the light, and a glint when it faces it squarely.
  const facing = Math.abs(view.nz);
  const toward = (front ? 1 : -1) * (view.nx * light.x + view.ny * light.y);
  const shade = Math.max(0, 0.34 * (1 - facing) + (front ? 0 : 0.2) - toward * 0.18);
  const glint = Math.max(0, facing * 0.05 + toward * 0.5) * (front ? 1 : 0.6);
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  if (shade > 0.01) {
    ctx.fillStyle = `rgba(6, 8, 12, ${Math.min(0.7, shade)})`;
    ctx.fillRect(cx - R * 1.3, cy - R * 1.3, R * 2.6, R * 2.6);
  }
  if (glint > 0.01) {
    // A soft band of light across the face, at right angles to the light, nearer the light's side.
    const gx = cx + (view.nx * DOME * R) / 2 + light.x * R * 0.42 * facing;
    const gy = cy + (view.ny * DOME * R) / 2 + light.y * R * 0.42 * facing;
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, R * 0.7);
    g.addColorStop(0, `rgba(255, 250, 240, ${Math.min(0.5, glint)})`);
    g.addColorStop(0.35, `rgba(255, 250, 240, ${Math.min(0.5, glint) * 0.4})`);
    g.addColorStop(1, "rgba(255, 250, 240, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(cx - R * 1.3, cy - R * 1.3, R * 2.6, R * 2.6);
  }
  ctx.restore();
}

/** The shadow it throws on the ledge under it (its own canvas: drawn under the shield). */
export function drawShadow(ctx: Ctx, view: View, x: number, y: number, R: number, lift: number): void {
  // Wide when it lies flat or faces us, a short line when it stands edge on.
  const w = R * Math.max(0.16, Math.hypot(view.a, view.c * 0.4)) * (1 + lift * 0.3);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(0, 0, 0, ${0.6 / (1 + lift * 2.5)})`);
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.save();
  ctx.translate(x, y + R * 0.02);
  ctx.scale(w * 1.12, R * 0.1);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TAU);
  ctx.fill();
  ctx.restore();
}
