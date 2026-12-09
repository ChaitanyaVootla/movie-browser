/**
 * Wax crayon on our page, in canvas 2D. A stroke is a pressure-varying core
 * (thin where the crayon lands and lifts), two thin ragged edges that skip in
 * places, and then the paper's tooth punched out of everything with a streaky
 * grain (destination-out): the speckled, broken line of a real crayon.
 * "Boil" = the same strokes painted with a fresh, small wobble.
 */

import { arcLengths, noise1, partialStroke, wobble, type Pt } from "./pen";
import type { Ink, Stroke } from "./shapes";

/** The suit red, a touch brighter than the accent so the wax reads on the dark left; and warm white. */
export const INK: Record<Ink, string> = {
  red: "rgb(240 52 50)",
  white: "rgb(241 235 220)",
};

export interface PaintOptions {
  /** Boil seed: a different number is a different redraw of the same line. */
  seed: number;
  /** Boil wobble in px (0 = the line as planned). */
  amp: number;
  /** The crayon's width in CSS px. */
  width: number;
  /** Device pixels per CSS px of the canvas. */
  dpr: number;
  /** Layer-space origin of the canvas (its top-left), in CSS px. */
  originX: number;
  originY: number;
  /** Draw only up to this pen time (ms), with the stroke times; omit for the whole doodle. */
  until?: number;
  times?: number[][];
}

const grainTiles = new Map<number, HTMLCanvasElement>();

/** A tile of paper tooth: short diagonal streaks and pits, in device pixels. Built once per dpr. */
export function grainTile(dpr: number): HTMLCanvasElement {
  const key = Math.round(dpr * 4) / 4;
  const cached = grainTiles.get(key);
  if (cached) return cached;
  const size = 96;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  if (g) {
    let a = 0x2f6b1d;
    const r = () => {
      a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
      return a / 4294967296;
    };
    const unit = Math.max(1, key * 0.8);
    g.lineCap = "round";
    for (let i = 0; i < 760; i++) {
      const x = r() * size;
      const y = r() * size;
      const ang = -0.62 + (r() - 0.5) * 0.5;
      const len = (1 + r() * 3.2) * unit;
      g.strokeStyle = `rgba(0,0,0,${(0.3 + r() * 0.65).toFixed(2)})`;
      g.lineWidth = (0.45 + r() * 0.7) * unit;
      // Wrap so the tile repeats seamlessly.
      for (const ox of [0, -size, size])
        for (const oy of [0, -size, size]) {
          g.beginPath();
          g.moveTo(x + ox, y + oy);
          g.lineTo(x + ox + Math.cos(ang) * len, y + oy + Math.sin(ang) * len);
          g.stroke();
        }
    }
  }
  grainTiles.set(key, c);
  return c;
}

function pressure(s: number, len: number, seed: number): number {
  const ends = Math.min(1, s / 9, (len - s) / 7);
  return (0.5 + 0.5 * Math.max(0, ends)) * (0.86 + 0.14 * noise1(seed, 7, s, 23));
}

/** Paints one stroke's points: core plus two ragged edges. */
function paintStroke(ctx: CanvasRenderingContext2D, pts: readonly Pt[], ink: Ink, width: number, seed: number): void {
  if (pts.length < 2) return;
  const s = arcLengths(pts);
  const len = s[s.length - 1];
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // A faint dark contact under the wax: the line sits ON the page and still reads where it
  // crosses red (the logo).
  ctx.strokeStyle = "rgb(16 4 6)";
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = width * 0.95 + 2;
  ctx.beginPath();
  ctx.moveTo(pts[0][0] + 0.7, pts[0][1] + 1);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + 0.7, pts[i][1] + 1);
  ctx.stroke();
  ctx.strokeStyle = INK[ink];
  // Core, in short runs so the pressure can change along it.
  ctx.globalAlpha = 0.93;
  for (let i = 0; i < pts.length - 1; i += 3) {
    const j = Math.min(pts.length - 1, i + 3);
    ctx.lineWidth = width * pressure((s[i] + s[j]) / 2, len, seed);
    ctx.beginPath();
    ctx.moveTo(pts[i][0], pts[i][1]);
    for (let q = i + 1; q <= j; q++) ctx.lineTo(pts[q][0], pts[q][1]);
    ctx.stroke();
  }
  if (len < 4) return;
  // Ragged edges that skip: wax catching the paper unevenly.
  ctx.lineWidth = Math.max(0.8, width * 0.34);
  ctx.globalAlpha = 0.6;
  for (const side of [-1, 1]) {
    ctx.setLineDash([9 + 14 * Math.abs(noise1(seed, side + 10, 0, 1)), 2.5, 5 + 9 * Math.abs(noise1(seed, side + 12, 1, 1)), 1.8]);
    ctx.lineDashOffset = 30 * noise1(seed, side + 14, 2, 1);
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const l = Math.hypot(dx, dy) || 1;
      const off = side * width * (0.4 + 0.14 * noise1(seed, side + 20, s[i], 6)) * pressure(s[i], len, seed);
      const x = pts[i][0] - (dy / l) * off;
      const y = pts[i][1] + (dx / l) * off;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

/** Paints strokes into a canvas (cleared first) whose top-left is at (originX, originY) in layer space. */
export function paintCrayon(ctx: CanvasRenderingContext2D, strokes: readonly Stroke[], o: PaintOptions): void {
  const c = ctx.canvas;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.setTransform(o.dpr, 0, 0, o.dpr, -o.originX * o.dpr, -o.originY * o.dpr);
  let drew = false;
  strokes.forEach((st, k) => {
    let pts: Pt[] | null = st.pts;
    if (o.until !== undefined && o.times?.[k]) pts = partialStroke(st.pts, o.times[k], o.until);
    if (!pts || pts.length < 2) return;
    const seed = (o.seed * 977 + k * 61) >>> 0;
    const p = o.amp > 0 ? wobble(pts, seed, o.amp, o.amp * 0.55) : pts;
    paintStroke(ctx, p, st.ink, o.width * st.weight, (k * 53 + 11) >>> 0);
    drew = true;
  });
  if (!drew) return;
  // The paper's tooth, in device pixels, shifted per redraw so the grain boils with the line.
  const tile = grainTile(o.dpr);
  const pattern = ctx.createPattern(tile, "repeat");
  if (!pattern) return;
  ctx.setTransform(1, 0, 0, 1, (o.seed * 37) % 96, (o.seed * 53) % 96);
  ctx.globalCompositeOperation = "destination-out";
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = pattern;
  ctx.fillRect(-96, -96, c.width + 192, c.height + 192);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
