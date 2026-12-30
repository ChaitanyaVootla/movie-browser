/** The wings' scales, painted once onto one sheet: fore wing left, hind wing right. Alpha: 1 = scales, in between = a clear pane. */
import { PAINTED_ONCE } from "../kit";
import { cloud, grit, noise } from "./noise";
import { cell, degrees, FORE, HIND, PANES, reachAt, reachTable, RING, scalloped, WINGS, type WingShape } from "./wing-shape";

/** Sheet pixels per wing length. */
const FINE = 372;
type Rgb = [number, number, number];
const CREAM: Rgb = [226, 211, 178];
const BONE: Rgb = [188, 168, 132];
const ASH: Rgb = [143, 134, 120];
const OLIVE: Rgb = [112, 96, 62];
const TAN: Rgb = [138, 101, 62];
const UMBER: Rgb = [74, 47, 30];
const DARK: Rgb = [34, 22, 15];
const ORANGE: Rgb = [186, 86, 34];

const step = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** 1 on a line at `at`, `half` wide to each side, soft edges. */
const line = (x: number, at: number, half: number, soft = half * 0.6): number => 1 - step(half, half + soft, Math.abs(x - at));

export interface WingSheet {
  canvas: HTMLCanvasElement;
  /** Per wing: left, top, width, height in shares of the sheet, for a wing's box. */
  parts: [number, number, number, number][];
}

/** One pixel's colour into `c`; returns its alpha (without the outline). */
function forePixel(c: Rgb, x: number, y: number, q: number, a: number, f: number, i: number, crest: number): number {
  const lay = (to: Rgb, k: number) => {
    c[0] += (to[0] - c[0]) * k;
    c[1] += (to[1] - c[1]) * k;
    c[2] += (to[2] - c[2]) * k;
  };
  const wave = (noise(a * 0.5 + 3, 2.5) - 0.5) * 0.05 + (cloud(x * 9, y * 9) - 0.5) * 0.02;
  const bow = Math.sin(Math.PI * f);
  c[0] = TAN[0]; c[1] = TAN[1]; c[2] = TAN[2];
  lay(OLIVE, step(0.62, 0.3, q) * 0.75);
  lay(UMBER, step(0.2, 0.05, q) * 0.3);
  // The dark shade across the middle.
  lay(UMBER, 0.72 * step(0.56, 0.68, q + wave) * step(0.76, 0.7, q + wave));
  lay(UMBER, 0.5 * step(0.4, 0.3, q + wave) * step(0.2, 0.28, q + wave));
  // First line: near the body, broken by the veins.
  const first = q + wave * 1.5 - 0.012 * (i >= 0 ? bow : 0);
  lay(CREAM, 0.8 * line(first, 0.292, 0.008));
  lay(DARK, 0.9 * line(first, 0.315, 0.011));
  // The great line and what lies outside it.
  const great = q + wave * 0.6 + 0.011 * (0.6 + 0.8 * noise(i * 3.1, 1)) * bow;
  const out = step(0.742, 0.756, great);
  lay(BONE, out * 0.92);
  lay(ORANGE, out * (0.55 + 0.4 * cloud(x * 7, y * 7 + 3)) * step(0.85, 0.76, great));
  lay(ASH, out * 0.7 * step(0.84, 0.9, great) * (0.5 + cloud(x * 14, y * 14)));
  lay(DARK, 0.95 * line(great, 0.728, 0.0125));
  lay(CREAM, 0.95 * line(great, 0.75, 0.0085));
  // Near the margin: a wavy thread, then olive, then the fringe.
  const rim = q - 0.022 * bow;
  lay(UMBER, 0.75 * line(rim, 0.905, 0.006));
  lay(OLIVE, step(0.912, 0.935, rim) * 0.75);
  lay(ORANGE, step(6, 0, Math.abs(a + 3)) * step(0.8, 0.95, q) * 0.7);
  lay(DARK, step(0.975, 0.99, q + 0.024 * bow) * 0.6);
  // The front edge: thick, grey, peppered.
  lay(ASH, step(0.05, 0.012, crest) * 0.85);
  lay(CREAM, step(0.045, 0.01, crest) * step(0.62, 0.8, grit(x * 150, y * 110)) * 0.8);
  // Long hair over the root.
  const hair = noise(x * 16 + y * 50, y * 130 - x * 26);
  lay(BONE, step(0.32, 0.08, q) * step(0.35, 0.8, hair) * 0.75);
  if (i >= 0 && q > 0.34) lay(DARK, 0.34 * step(0.09, 0.02, Math.min(f, 1 - f)) * step(0.98, 0.9, q));
  // The three clear panes, each in a dark and a pale rim.
  let alpha = 1;
  for (const p of PANES) {
    const across = ((a - p.a) * Math.PI * q * 1.05) / 180;
    const d = Math.hypot((q - p.q) / p.long, across / p.wide) - 1 + (noise(x * 60, y * 60) - 0.5) * 0.16;
    if (d > 1) continue;
    lay(DARK, 0.85 * step(0.95, 0.6, d));
    lay(CREAM, 0.95 * step(0.52, 0.36, d));
    if (d < 0.12) {
      const k = step(0.1, -0.06, d);
      lay([150, 146, 132], k);
      alpha = 1 - 0.7 * k;
    }
  }
  return alpha;
}

function hindPixel(c: Rgb, x: number, y: number, q: number, a: number, f: number, i: number): number {
  const lay = (to: Rgb, k: number) => {
    c[0] += (to[0] - c[0]) * k;
    c[1] += (to[1] - c[1]) * k;
    c[2] += (to[2] - c[2]) * k;
  };
  const wave = (noise(a * 0.3 + 9, 6.5) - 0.5) * 0.05 + (cloud(x * 9 + 4, y * 9) - 0.5) * 0.02;
  const bow = Math.sin(Math.PI * f);
  c[0] = TAN[0]; c[1] = TAN[1]; c[2] = TAN[2];
  lay(ORANGE, 0.45 * step(0.55, 0.2, q));
  lay(UMBER, 0.8 * step(0.5, 0.74, q + wave));
  // The ring: pale, a little uneven, nothing in it but the wing itself.
  const d = Math.hypot(x - RING.x, (y - RING.y) * 1.04) + (noise(x * 14, y * 14) - 0.5) * 0.016;
  lay(UMBER, 0.75 * step(RING.r + 0.075, RING.r + 0.03, d));
  lay(TAN, 0.7 * step(RING.r - 0.03, RING.r - 0.075, d));
  lay(DARK, 0.92 * line(d, RING.r, RING.wide * 0.5 + 0.017, 0.012));
  lay([240, 229, 200], line(d, RING.r, RING.wide * 0.5, 0.008));
  const great = q + wave * 0.6 + 0.017 * (0.6 + 0.8 * noise(i * 3.1, 8)) * bow;
  const out = step(0.8, 0.815, great);
  lay(BONE, out * 0.92);
  lay(ORANGE, out * (0.4 + 0.45 * cloud(x * 7, y * 7 + 5)) * step(0.885, 0.82, great));
  lay(DARK, 0.95 * line(great, 0.785, 0.0125));
  lay(CREAM, 0.95 * line(great, 0.808, 0.008));
  const rim = q - 0.03 * bow;
  lay(UMBER, 0.7 * line(rim, 0.915, 0.007));
  lay(OLIVE, step(0.925, 0.945, rim) * 0.7);
  lay(DARK, step(0.965, 0.985, q + 0.035 * bow) * 0.55);
  const hair = noise(x * 46 + y * 8, y * 16);
  lay(BONE, step(0.42, 0.12, q) * step(0.35, 0.8, hair) * 0.8);
  lay(BONE, step(0.1, 0.02, x) * step(0.3, 0.75, hair) * 0.7);
  if (i >= 0 && q > 0.4) lay(DARK, 0.26 * step(0.09, 0.02, Math.min(f, 1 - f)) * step(0.98, 0.9, q));
  return 1;
}

/** Height of the front edge at x (the fore wing's upper outline), 128 steps over 0..1.02. */
function crestTable(shape: WingShape): Float32Array {
  const table = new Float32Array(128).fill(-1);
  const edge = scalloped(shape);
  edge.forEach((p, k) => {
    const n = edge[(k + 1) % edge.length];
    const [i0, i1] = [p.x, n.x].map((x) => (x / 1.02) * 127).sort((u, v) => u - v);
    for (let i = Math.max(0, Math.ceil(i0)); i <= Math.min(127, i1); i++) table[i] = Math.max(table[i], p.y + ((n.y - p.y) * ((i * 1.02) / 127 - p.x)) / (n.x - p.x || 1));
  });
  return table;
}

export function* paintWings(): Generator<void, WingSheet | null, void> {
  const gap = 6;
  const sizes = WINGS.map((w) => [Math.round(w.box[2] * FINE), Math.round(w.box[3] * FINE)] as const);
  const canvas = document.createElement("canvas");
  canvas.width = sizes[0][0] + sizes[1][0] + gap;
  canvas.height = Math.max(sizes[0][1], sizes[1][1]);
  const g = canvas.getContext("2d", PAINTED_ONCE);
  if (!g) return null;
  const parts: WingSheet["parts"] = [];
  let left = 0;
  for (const [n, shape] of WINGS.entries()) {
    const [w, h] = sizes[n];
    const [bx, by, , bh] = shape.box;
    // The outline first: its soft edge is the wing's edge.
    g.fillStyle = "#fff";
    g.beginPath();
    scalloped(shape).forEach((p, k) => (k ? g.lineTo : g.moveTo).call(g, left + (p.x - bx) * FINE, (by + bh - p.y) * FINE));
    g.closePath();
    g.fill();
    const image = g.getImageData(left, 0, w, h);
    const px = image.data;
    const reach = reachTable(shape);
    const crest = crestTable(FORE);
    const c: Rgb = [0, 0, 0];
    yield;
    for (let py = 0; py < h; py++) {
      const y = by + bh - (py + 0.5) / FINE;
      for (let ix = 0; ix < w; ix++) {
        const at = (py * w + ix) * 4;
        const x = bx + (ix + 0.5) / FINE;
        const a = degrees(shape, x, y);
        const q = Math.hypot(x - shape.hub[0], y - shape.hub[1]) / reachAt(reach, a);
        const cover = px[at + 3];
        if (cover === 0) continue;
        const { i, f } = cell(shape, a);
        const alpha = shape === HIND ? hindPixel(c, x, y, q, a, f, i) : forePixel(c, x, y, q, a, f, i, crest[Math.max(0, Math.min(127, Math.round((x / 1.02) * 127)))] - y);
        // Scales: rows across the wing, each a shade of its own.
        const row = q * 210;
        const scale = 0.8 + 0.24 * grit(a * 9 + Math.floor(row) * 0.5, row) + 0.22 * (cloud(x * 26, y * 26) - 0.5);
        px[at] = c[0] * scale;
        px[at + 1] = c[1] * scale;
        px[at + 2] = c[2] * scale;
        px[at + 3] = cover * alpha;
      }
      if (py % 4 === 3) yield;
    }
    g.putImageData(image, left, 0);
    parts.push([left / canvas.width, 0, w / canvas.width, h / canvas.height]);
    left += w + gap;
    yield;
  }
  return { canvas, parts };
}
