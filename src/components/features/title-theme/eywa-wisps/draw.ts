/**
 * Drawing the woodsprites, additively ("lighter"), as the art direction asks:
 * a tiny hot white core, hair-fine filaments going from white at the core to
 * cyan to nothing at the tips, each ending in a bead of light, lit roots, and one
 * soft halo (radius 2.5x the bell, about 20% alpha) that swells with a flare on
 * every snap. No hard outlines: they are the light source in a black frame. The
 * near one is a little soft (one faint wide pass), the far one 45% bright.
 *
 * The gradient along a filament is three passes over its segments (root,
 * middle, tip), one path each for the whole sprite. The halo and the core are
 * baked radial sprites. No shadowBlur, no gradients per frame.
 */

import { FILAMENT_NODES } from "./chains";
import type { WispTint } from "./params";
import { DEPTHS, OPEN, type Wisp } from "./wisp";

type Rgb = readonly [number, number, number];

interface Palette {
  /** oklch(0.98 0.02 200) */
  core: Rgb;
  /** oklch(0.82 0.12 205) */
  cyan: Rgb;
}

const PALETTES: Record<WispTint, Palette> = {
  forest: { core: [240, 253, 255], cyan: [82, 212, 236] },
  // Under water: a greener aqua.
  sea: { core: [236, 255, 250], cyan: [70, 222, 206] },
};

const rgb = (c: Rgb) => `rgb(${c[0]},${c[1]},${c[2]})`;
/** Halfway between white and the cyan, for the filaments' middle. */
const mid = (a: Rgb, b: Rgb): Rgb => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

export interface Ink {
  halo: HTMLCanvasElement;
  core: HTMLCanvasElement;
  white: string;
  middle: string;
  cyan: string;
}

function radial(size: number, stops: readonly (readonly [number, string])[]): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

export function bakeInk(tint: WispTint): Ink {
  const p = PALETTES[tint];
  const [r, g, b] = p.cyan;
  const [cr, cg, cb] = p.core;
  return {
    halo: radial(128, [
      [0, `rgba(${r},${g},${b},1)`],
      [0.35, `rgba(${r},${g},${b},0.45)`],
      [0.7, `rgba(${r},${g},${b},0.1)`],
      [1, `rgba(${r},${g},${b},0)`],
    ]),
    core: radial(64, [
      [0, `rgba(${cr},${cg},${cb},1)`],
      [0.22, `rgba(${cr},${cg},${cb},0.85)`],
      [0.5, `rgba(${r},${g},${b},0.25)`],
      [1, `rgba(${r},${g},${b},0)`],
    ]),
    white: rgb(p.core),
    middle: rgb(mid(p.core, p.cyan)),
    cyan: rgb(p.cyan),
  };
}

export interface DrawOpts {
  /** Overall opacity (scroll fade). */
  alpha: number;
  /** Cheap mode (frame governor level 2): no soft pass. */
  cheap: boolean;
  /** Draw offset (pointer parallax), px. */
  dx: number;
  dy: number;
}

/** Segments [from, to) of every filament, as one path. */
function segments(ctx: CanvasRenderingContext2D, w: Wisp, from: number, to: number, dx: number, dy: number) {
  ctx.beginPath();
  for (const c of w.filaments) {
    ctx.moveTo(c.x[from] + dx, c.y[from] + dy);
    for (let k = from + 1; k <= to; k++) ctx.lineTo(c.x[k] + dx, c.y[k] + dy);
  }
}

export function drawWisp(ctx: CanvasRenderingContext2D, w: Wisp, ink: Ink, o: DrawOpts) {
  const d = DEPTHS[w.kind];
  const a = o.alpha * w.fade * d.bright;
  if (a <= 0.004) return;
  const { dx, dy } = o;
  const glow = w.glow * (1 + 0.8 * w.flash);
  const flare = w.coreBoost; // 0.6 on a snap, decays after
  const hair = w.kind === "near" ? 1.4 : w.kind === "mid" ? 1 : 0.8;
  // The umbrella's centre, a little above the core along the axis.
  const open = w.spread / OPEN;
  const cx = w.x + Math.sin(w.heading) * w.bw * 0.3 + dx;
  const cy = w.y - Math.cos(w.heading) * w.bw * 0.3 + dy;
  const last = FILAMENT_NODES - 1;

  // One soft halo, radius 2.5x the bell, ~20% alpha; it swells on a snap.
  const hr = w.bw * 2.5 * (1 + 0.15 * flare);
  ctx.globalAlpha = Math.min(1, a * 0.2 * glow * (0.85 + 0.15 * open) * (1 + 0.9 * flare));
  ctx.drawImage(ink.halo, cx - hr, cy - hr, hr * 2, hr * 2);

  if (!o.cheap) {
    // The lit roots: a wide soft glow where the filaments leave the core.
    segments(ctx, w, 0, 2, dx, dy);
    ctx.strokeStyle = ink.cyan;
    ctx.lineWidth = hair * 3.2;
    ctx.globalAlpha = Math.min(1, a * 0.16 * glow * (1 + flare));
    ctx.stroke();
    // The near one is a touch soft all along.
    if (d.soft) {
      segments(ctx, w, 0, last, dx, dy);
      ctx.lineWidth = 3;
      ctx.globalAlpha = a * 0.07 * glow;
      ctx.stroke();
    }
  }
  // White at the core, cyan in the middle, fading out at the tips.
  ctx.lineWidth = hair;
  segments(ctx, w, 0, 2, dx, dy);
  ctx.strokeStyle = ink.white;
  ctx.globalAlpha = Math.min(1, a * 0.95 * glow);
  ctx.stroke();
  segments(ctx, w, 2, 4, dx, dy);
  ctx.strokeStyle = ink.middle;
  ctx.globalAlpha = Math.min(1, a * 0.75 * glow);
  ctx.stroke();
  segments(ctx, w, 4, last, dx, dy);
  ctx.strokeStyle = ink.cyan;
  ctx.globalAlpha = Math.min(1, a * 0.45 * glow);
  ctx.stroke();

  // A bead of light at each tip.
  ctx.beginPath();
  const br = Math.max(0.9, w.bw * 0.022);
  for (const c of w.filaments) {
    const x = c.x[last] + dx;
    const y = c.y[last] + dy;
    ctx.moveTo(x + br, y);
    ctx.arc(x, y, br, 0, Math.PI * 2);
  }
  ctx.fillStyle = ink.middle;
  ctx.globalAlpha = Math.min(1, a * 0.62 * glow);
  ctx.fill();

  // The hot core; it flares on a snap.
  const cr = Math.max(3, w.bw * 0.13) * (1 + 0.25 * flare);
  ctx.globalAlpha = Math.min(1, a * glow * (1 + flare));
  ctx.drawImage(ink.core, w.x + dx - cr, w.y + dy - cr, cr * 2, cr * 2);
}
