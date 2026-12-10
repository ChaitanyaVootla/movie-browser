/**
 * Drawing the woodsprites, additively ("lighter"), so where filaments gather at
 * the hub the light builds up the way it does on film. This is v1's drawing
 * (the owner's "more accurate model"), moved toward the film stills: the seed
 * hangs on a short stalk under the hub, the filaments droop past it, and each
 * ends in a small bright plume.
 *
 * Per woodsprite: a soft halo around the bell and a hot seed (two baked radial
 * sprites, drawn with drawImage), the filaments as one path per side (front and
 * back of the dome) stroked twice (a wide faint glow, then a fine bright
 * line), the white-hot roots, the plumes, and the stalk and under-wisps as one
 * path. No shadowBlur and no per-frame gradients: everything costly is baked
 * once.
 */

import type { WispTint } from "./params";
import { RIB_NODES, STALK, ribFacing, type Chain, type Wisp } from "./wisp";

type Rgb = readonly [number, number, number];

interface Palette {
  core: Rgb;
  line: Rgb;
  glow: Rgb;
}

const PALETTES: Record<WispTint, Palette> = {
  // The Tree of Souls at night: white filaments in a cool cyan glow.
  forest: { core: [240, 251, 255], line: [178, 228, 255], glow: [80, 180, 255] },
  // Under water: a greener, aquatic cyan.
  sea: { core: [232, 255, 250], line: [160, 240, 232], glow: [52, 206, 210] },
};

const rgb = (c: Rgb) => `rgb(${c[0]},${c[1]},${c[2]})`;

export interface Ink {
  halo: HTMLCanvasElement;
  core: HTMLCanvasElement;
  line: string;
  glow: string;
  tip: string;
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
  const [r, g, b] = p.glow;
  const [cr, cg, cb] = p.core;
  return {
    halo: radial(128, [
      [0, `rgba(${r},${g},${b},0.5)`],
      [0.3, `rgba(${r},${g},${b},0.2)`],
      [0.65, `rgba(${r},${g},${b},0.055)`],
      [1, `rgba(${r},${g},${b},0)`],
    ]),
    core: radial(64, [
      [0, `rgba(${cr},${cg},${cb},1)`],
      [0.18, `rgba(${cr},${cg},${cb},0.9)`],
      [0.4, `rgba(${r},${g},${b},0.35)`],
      [1, `rgba(${r},${g},${b},0)`],
    ]),
    line: rgb(p.line),
    glow: rgb(p.glow),
    tip: rgb(p.core),
  };
}

/** A smooth curve through a chain's nodes (quadratic through the midpoints). */
function trace(ctx: CanvasRenderingContext2D, c: Chain) {
  const n = c.x.length;
  ctx.moveTo(c.x[0], c.y[0]);
  for (let k = 1; k < n - 1; k++) {
    const mx = (c.x[k] + c.x[k + 1]) / 2;
    const my = (c.y[k] + c.y[k + 1]) / 2;
    ctx.quadraticCurveTo(c.x[k], c.y[k], mx, my);
  }
  ctx.lineTo(c.x[n - 1], c.y[n - 1]);
}

/** The first `upto` nodes of a chain, straight (short, so it reads as the curve). */
function traceHead(ctx: CanvasRenderingContext2D, c: Chain, upto: number) {
  ctx.moveTo(c.x[0], c.y[0]);
  for (let k = 1; k < upto; k++) ctx.lineTo(c.x[k], c.y[k]);
}

export interface DrawOpts {
  /** Overall opacity (scroll fade). */
  alpha: number;
  /** Cheap mode (frame governor level 2): no wide glow strokes. */
  cheap: boolean;
}

export function drawWisp(ctx: CanvasRenderingContext2D, w: Wisp, ink: Ink, o: DrawOpts) {
  const a = o.alpha * w.fade * (0.4 + 0.6 * w.depth);
  if (a <= 0.004) return;
  const glow = w.glow;
  const lineScale = 0.8 + 0.4 * w.depth;
  const sin = Math.sin(w.heading);
  const cos = Math.cos(w.heading);
  const hx = w.x + sin * w.size * STALK;
  const hy = w.y - cos * w.size * STALK;
  // The bell's heart: around the hub, a little toward the seed when it is drawn in.
  const up = w.size * (STALK + 0.12 - 0.2 * w.gather);
  const cx = w.x + sin * up;
  const cy = w.y - cos * up;

  // Perched on a letter: a soft cyan bloom that lights the letter around it.
  if (w.perch > 0.01) {
    const br = w.size * (1.7 + 0.25 * glow);
    ctx.globalAlpha = Math.min(1, a * 0.8 * w.perch * (0.8 + 0.2 * glow));
    ctx.drawImage(ink.halo, w.x - br, w.y - br * 0.9, br * 2, br * 2);
  }

  // Halo around the bell: soft, never blown out.
  const hr = w.size * (1.12 + 0.14 * glow);
  ctx.globalAlpha = Math.min(1, a * 0.36 * glow);
  ctx.drawImage(ink.halo, cx - hr, cy - hr, hr * 2, hr * 2);

  // The stalk from the seed to the hub, and the faint wisps under the seed.
  ctx.beginPath();
  ctx.moveTo(w.x, w.y);
  ctx.lineTo(hx, hy);
  for (const t of w.tendrils) trace(ctx, t);
  ctx.strokeStyle = ink.line;
  ctx.lineWidth = 0.8 * lineScale;
  ctx.globalAlpha = Math.min(1, a * 0.4 * glow);
  ctx.stroke();

  // Filaments: back of the fountain first (dimmer), then the front.
  for (let side = 0; side < 2; side++) {
    const front = side === 1;
    ctx.beginPath();
    let any = false;
    for (let i = 0; i < w.ribs.length; i++) {
      if (ribFacing(w, i) > 0 !== front) continue;
      trace(ctx, w.ribs[i]);
      any = true;
    }
    if (!any) continue;
    // The wide glow only on the front: behind, it is lost in the halo.
    if (!o.cheap && front) {
      ctx.strokeStyle = ink.glow;
      ctx.lineWidth = 3.4 * lineScale;
      ctx.globalAlpha = a * 0.12 * glow;
      ctx.stroke();
    }
    ctx.strokeStyle = ink.line;
    ctx.lineWidth = (front ? 1 : 0.75) * lineScale;
    ctx.globalAlpha = Math.min(1, a * (front ? 0.66 : 0.32) * glow);
    ctx.stroke();
  }

  // The filaments are white-hot where they leave the hub.
  ctx.beginPath();
  for (const rib of w.ribs) traceHead(ctx, rib, 3);
  ctx.strokeStyle = ink.tip;
  ctx.lineWidth = 0.9 * lineScale;
  ctx.globalAlpha = Math.min(1, a * 0.45 * glow);
  ctx.stroke();

  // A bright plume at the end of each front filament.
  ctx.beginPath();
  const k = RIB_NODES - 1;
  for (let i = 0; i < w.ribs.length; i++) {
    if (ribFacing(w, i) < -0.35) continue;
    const rib = w.ribs[i];
    const x = rib.x[k];
    const y = rib.y[k];
    ctx.moveTo(x + (rib.x[k - 1] - x) * 0.42, y + (rib.y[k - 1] - y) * 0.42);
    ctx.lineTo(x, y);
  }
  ctx.strokeStyle = ink.tip;
  ctx.lineCap = "round";
  ctx.lineWidth = (1.3 + 0.9 * w.depth) * (0.8 + 0.2 * glow);
  ctx.globalAlpha = Math.min(1, a * 0.62 * glow);
  ctx.stroke();
  ctx.lineCap = "butt";

  // The seed: a small elongated hot glow hanging under the hub, along the axis.
  const cr = w.size * (0.15 + 0.04 * glow);
  ctx.globalAlpha = Math.min(1, a * 0.95 * Math.min(1.4, glow));
  if (Math.abs(w.heading) < 0.02) {
    ctx.drawImage(ink.core, w.x - cr, w.y - cr * 1.5, cr * 2, cr * 3);
  } else {
    ctx.translate(w.x, w.y);
    ctx.rotate(w.heading);
    ctx.drawImage(ink.core, -cr, -cr * 1.5, cr * 2, cr * 3);
    ctx.rotate(-w.heading);
    ctx.translate(-w.x, -w.y);
  }
  // A small light at the hub.
  const hc = cr * 0.7;
  ctx.globalAlpha = Math.min(1, a * 0.7 * glow);
  ctx.drawImage(ink.core, hx - hc, hy - hc, hc * 2, hc * 2);
}
