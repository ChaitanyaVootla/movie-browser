/**
 * One hunting arrow, painted straight: the letter at x = 0, the nock at x = length,
 * the shaft along y = 0. A hand-shaved ash shaft, barred golden feathers like those in
 * her quiver tied on with sinew, one of them dyed, all of it used many times.
 */
import { PAINTED_ONCE, clamp, createRng, lerp, smoothstep } from "../kit";

type Ctx = CanvasRenderingContext2D;
export interface ArrowSize {
  length: number;
  /** Half the shaft's thickness. */
  r: number;
}
/** Shares of the length where the feathers start and end. */
export const FEATHER = { from: 0.66, to: 0.925 } as const;
/** The iron point's length, in shaft lengths; only seen in the air. */
export const HEAD = 0.1;
/** Room round the shaft in the sprite, in shaft half-thicknesses. */
export const HALF_HEIGHT = 7.4;

/** Not quite straight, never quite even. */
const waver = (t: number): number => 0.16 * Math.sin(t * 7.3 + 0.6) + 0.1 * Math.sin(t * 17.1);

function paintShaft(c: Ctx, s: ArrowSize, rng: () => number): void {
  const { length: L, r } = s;
  const step = Math.max(0.5, L / 420);
  for (let x = 0; x < L * 0.985; x += step) {
    const t = x / L;
    const y = waver(t) * r;
    const h = r * (0.94 + 0.07 * Math.sin(t * 23 + 1) + 0.05 * Math.sin(t * 61));
    // Lit by the fire below: the belly glows, the back is in the dark.
    const g = c.createLinearGradient(0, y - h, 0, y + h);
    const patch = 0.82 + 0.18 * Math.sin(t * 11 + 2) + 0.1 * Math.sin(t * 37);
    const dim = (0.66 + 0.34 * smoothstep(0, 0.12, t)) * patch;
    const tone = (R: number, G: number, B: number) => `rgb(${Math.round(R * dim)},${Math.round(G * dim)},${Math.round(B * dim)})`;
    g.addColorStop(0, tone(66, 42, 26));
    g.addColorStop(0.24, tone(108, 72, 42));
    g.addColorStop(0.5, tone(158, 108, 60));
    g.addColorStop(0.82, tone(236, 158, 78));
    g.addColorStop(1, tone(255, 134, 48));
    c.fillStyle = g;
    c.fillRect(x, y - h, step + 0.4, h * 2);
  }
  c.save();
  c.globalCompositeOperation = "source-atop";
  // Grain and draw-knife facets: long fine lines, never quite parallel.
  for (let i = 0; i < 260; i++) {
    const x = rng() * L;
    const len = L * (0.02 + rng() * 0.12);
    const y = (rng() * 2 - 1) * r;
    c.strokeStyle = rng() < 0.62 ? `rgba(34,20,10,${0.1 + rng() * 0.32})` : `rgba(232,202,152,${0.06 + rng() * 0.2})`;
    c.lineWidth = r * (0.06 + rng() * 0.13);
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + len / 2, y + (rng() - 0.5) * r * 0.3, x + len, y + (rng() - 0.5) * r * 0.24);
    c.stroke();
  }
  // Knots, dents, old mud and blood-dark stains nearer the point.
  for (let i = 0; i < 26; i++) {
    const t = rng() ** 1.6;
    c.fillStyle = `rgba(${rng() < 0.5 ? "28,17,9" : "52,40,22"},${0.18 + rng() * 0.4})`;
    c.beginPath();
    c.ellipse(t * L * 0.95, (rng() * 2 - 1) * r * 0.8, r * (0.2 + rng() * 1.4), r * (0.1 + rng() * 0.35), 0, 0, 7);
    c.fill();
  }
  c.restore();
}

interface Vane {
  /** Reach away from the shaft, in shaft half-thicknesses, signed (up is negative). */
  reach: number;
  /** Where it leaves the shaft. */
  root: number;
  dyed: boolean;
  /** How much light it gets. */
  light: number;
  /** Rows of missing barbs: shares along the vane. */
  splits: readonly number[];
}
/** The cut of the feather: low at the front, highest near the back, then trimmed off. */
export function vaneHeight(t: number): number {
  return clamp(t, 0, 1) <= 0 || t >= 1 ? 0 : smoothstep(0, 0.72, t) ** 0.75 * (1 - 0.32 * smoothstep(0.78, 1, t));
}

function paintVane(c: Ctx, s: ArrowSize, rng: () => number, v: Vane): void {
  const { length: L, r } = s;
  const x0 = L * FEATHER.from;
  const span = L * (FEATHER.to - FEATHER.from);
  const barbs = Math.round(span / (r * 0.115));
  const up = Math.sign(v.reach);
  let droop = 0;
  c.lineCap = "round";
  for (let i = 0; i < barbs; i++) {
    const t = i / barbs;
    const gap = v.splits.some((p) => t > p && t < p + 0.022);
    if (gap) {
      droop = 0.55;
      continue;
    }
    droop *= 0.86;
    const h = vaneHeight(t) * Math.abs(v.reach) * r * (0.93 + rng() * 0.1 - droop * 0.24);
    if (h < 0.2) continue;
    // Barbs lean back towards the nock and curl a little at the end.
    const sweep = h * (0.72 + droop * 0.7 + 0.1 * Math.sin(t * 19));
    const x = x0 + t * span;
    const y = waver(x / L) * r + v.root * r;
    const parts = 5;
    let px = x;
    let py = y;
    for (let k = 1; k <= parts; k++) {
      const q = k / parts;
      const nx = x + sweep * q ** 1.25;
      const ny = y + up * h * q;
      // Dark bars run across the vane, broken from barb to barb; the edge is worn pale.
      const bar = smoothstep(0.1, 0.55, Math.sin((t * 5.2 + q * 0.42) * Math.PI * 2 + 0.7) + (rng() - 0.5) * 0.5);
      const shade = v.light * (0.72 + 0.28 * q) * (0.86 + rng() * 0.26);
      const base = v.dyed ? [lerp(186, 96, bar), lerp(62, 28, bar), lerp(24, 12, bar)] : [lerp(250, 150, bar), lerp(206, 100, bar), lerp(128, 44, bar)];
      const worn = q > 0.7 ? 1.12 : 1;
      c.strokeStyle = `rgba(${Math.round(base[0] * shade * worn)},${Math.round(base[1] * shade * worn)},${Math.round(base[2] * shade * worn)},${k === parts ? 0.62 : 0.95})`;
      c.lineWidth = r * (0.21 - 0.09 * q);
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(nx, ny);
      c.stroke();
      px = nx;
      py = ny;
    }
  }
  // The quill it grows from.
  c.strokeStyle = `rgba(${Math.round(196 * v.light)},${Math.round(178 * v.light)},${Math.round(140 * v.light)},0.9)`;
  c.lineWidth = r * 0.24;
  c.beginPath();
  for (let i = 0; i <= 12; i++) {
    const x = x0 - span * 0.05 + (i / 12) * span * 1.08;
    c.lineTo(x, waver(x / L) * r + v.root * r);
  }
  c.stroke();
}

/** Sinew or thread wound round the shaft from x0 to x1. */
function paintBinding(c: Ctx, s: ArrowSize, rng: () => number, x0: number, x1: number, rgb: readonly [number, number, number]): void {
  const { length: L, r } = s;
  const pitch = r * 0.3;
  for (let x = x0; x < x1; x += pitch) {
    const y = waver(x / L) * r;
    const h = r * (1.1 + rng() * 0.12);
    const lean = r * 0.18;
    const v = 0.7 + rng() * 0.45;
    const g = c.createLinearGradient(0, y - h, 0, y + h);
    const tone = (k: number) => `rgb(${rgb.map((q) => Math.round(Math.min(255, q * k * v))).join(",")})`;
    g.addColorStop(0, tone(0.9));
    g.addColorStop(0.28, tone(1.25));
    g.addColorStop(0.65, tone(0.55));
    g.addColorStop(1, tone(0.24));
    c.strokeStyle = g;
    c.lineWidth = pitch * 0.92;
    c.beginPath();
    c.moveTo(x + lean, y - h);
    c.quadraticCurveTo(x + lean * 0.2, y, x - lean, y + h);
    c.stroke();
  }
}

function paintNock(c: Ctx, s: ArrowSize): void {
  const { length: L, r } = s;
  const y = waver(0.985) * r;
  const x = L * 0.972;
  const g = c.createLinearGradient(0, y - r * 1.2, 0, y + r * 1.2);
  g.addColorStop(0, "#4a3320");
  g.addColorStop(0.35, "#8a6238");
  g.addColorStop(0.75, "#e0a058");
  g.addColorStop(1, "#ff9440");
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x, y - r * 0.98);
  c.lineTo(L * 0.988, y - r * 1.18);
  c.quadraticCurveTo(L * 1.001, y - r * 1.16, L, y - r * 0.52);
  c.lineTo(L * 0.984, y - r * 0.2);
  c.lineTo(L * 0.984, y + r * 0.22);
  c.lineTo(L, y + r * 0.54);
  c.quadraticCurveTo(L * 1.001, y + r * 1.16, L * 0.988, y + r * 1.16);
  c.lineTo(x, y + r * 0.98);
  c.fill();
  c.strokeStyle = "rgba(20,12,6,0.75)";
  c.lineWidth = r * 0.16;
  c.beginPath();
  c.moveTo(L * 0.9995, y - r * 0.44);
  c.lineTo(L * 0.984, y - r * 0.16);
  c.lineTo(L * 0.984, y + r * 0.2);
  c.lineTo(L * 0.9995, y + r * 0.46);
  c.stroke();
}

/** A forged point: a socket and a flat leaf, dark from the fire, its edges filed bright. */
function paintHead(c: Ctx, s: ArrowSize): void {
  const { length: L, r } = s;
  const y = waver(0) * r;
  const tip = -L * HEAD * 0.97;
  const wide = -L * HEAD * 0.42;
  const g = c.createLinearGradient(0, y - r * 1.9, 0, y + r * 1.9);
  g.addColorStop(0, "#b4b9ba");
  g.addColorStop(0.16, "#5c6162");
  g.addColorStop(0.48, "#8b8f8c");
  g.addColorStop(0.52, "#33373a");
  g.addColorStop(0.88, "#1e2123");
  g.addColorStop(1, "#6d7274");
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(L * 0.004, y - r * 1.02);
  c.lineTo(wide * 0.5, y - r * 0.8);
  c.quadraticCurveTo(wide * 0.8, y - r * 1.8, wide, y - r * 1.86);
  c.quadraticCurveTo(tip * 0.8, y - r * 0.9, tip, y);
  c.quadraticCurveTo(tip * 0.8, y + r * 0.94, wide, y + r * 1.8);
  c.quadraticCurveTo(wide * 0.8, y + r * 1.7, wide * 0.5, y + r * 0.8);
  c.lineTo(L * 0.004, y + r * 1.02);
  c.fill();
}

/** Paints the whole arrow; the origin is on the shaft at the letter. */
export function paintArrow(c: Ctx, s: ArrowSize, seed: number): void {
  const rng = createRng(seed);
  const { length: L } = s;
  // Far feather, then the shaft over its root, then the near ones.
  paintVane(c, s, rng, { reach: -6.3, root: -0.55, dyed: false, light: 0.95, splits: [0.36 + rng() * 0.2, 0.74 + rng() * 0.08] });
  paintVane(c, s, rng, { reach: 5.2, root: 0.6, dyed: false, light: 1.04, splits: [0.3 + rng() * 0.3] });
  paintHead(c, s);
  paintShaft(c, s, rng);
  paintVane(c, s, rng, { reach: 2.9, root: 0.05, dyed: true, light: 0.95, splits: [0.5 + rng() * 0.2] });
  const sinew = [150, 128, 92] as const;
  paintBinding(c, s, rng, L * (FEATHER.from - 0.028), L * (FEATHER.from + 0.008), sinew);
  paintBinding(c, s, rng, L * (FEATHER.to + 0.006), L * (FEATHER.to + 0.032), sinew);
  // The maker's rings, half rubbed off.
  for (const [at, w, rgb] of [[0.585, 0.011, [112, 38, 22]], [0.606, 0.005, [40, 32, 26]], [0.617, 0.011, [112, 38, 22]]] as const) {
    c.save();
    c.globalAlpha = 0.8;
    paintBinding(c, { length: L, r: s.r * 0.92 }, rng, L * at, L * (at + w), rgb);
    c.restore();
  }
  paintNock(c, s);
  c.save();
  // The shade of the letter near the hole.
  c.globalCompositeOperation = "source-atop";
  const dark = c.createLinearGradient(0, 0, L * 0.16, 0);
  dark.addColorStop(0, "rgba(6,5,3,0.5)");
  dark.addColorStop(1, "rgba(6,5,3,0)");
  c.fillStyle = dark;
  c.fillRect(0, -s.r * HALF_HEIGHT, L * 0.16, s.r * HALF_HEIGHT * 2);
  c.restore();
}

/** How far a stuck arrow is bent at `t` (0 at the letter, 1 at the nock) for a deflection of 1 at the nock. */
export const bendShape = (t: number): number => (t * t * (3 - t)) / 2;
/** Its slope there, per unit of t. */
export const bendSlope = (t: number): number => (6 * t - 3 * t * t) / 2;

/** Draws the painted arrow bent by `flex` px at the nock and grown towards the viewer. The context's origin is at the hole, x along the arrow. */
export function drawBent(c: Ctx, sprite: HTMLCanvasElement, s: ArrowSize, flex: number): void {
  const n = 22;
  const scale = sprite.width / (s.length * (1.01 + HEAD));
  const head = s.length * HEAD * scale;
  const long = sprite.width - head;
  const half = s.r * HALF_HEIGHT;
  for (let i = 0; i < n; i++) {
    const t0 = i / n;
    const w = (s.length * 1.01) / n;
    const grow = lerp(0.8, 1.14, t0);
    c.save();
    c.translate(t0 * s.length * 1.01, bendShape(t0) * flex);
    c.rotate((bendSlope(t0 + 0.5 / n) * flex) / s.length);
    const sw = Math.min(long - t0 * long, w * scale + 1.2);
    c.drawImage(sprite, head + t0 * long, 0, sw, sprite.height, 0, -half * grow, sw / scale, half * 2 * grow);
    c.restore();
  }
}

/** One arrow on its own canvas, at `k` pixels per px. */
export function arrowSprite(s: ArrowSize, seed: number, k: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(s.length * (1.01 + HEAD) * k);
  canvas.height = Math.ceil(s.r * HALF_HEIGHT * 2 * k);
  const c = canvas.getContext("2d", PAINTED_ONCE);
  if (c) {
    c.scale(k, k);
    c.translate(s.length * HEAD, s.r * HALF_HEIGHT);
    paintArrow(c, s, seed);
  }
  return canvas;
}
