/**
 * Drawing the logo's light (DOM canvas work; the maths is in `edges.ts`): two
 * masks of the letters' upper edges built once per logo size (crisp, and a
 * blurred halo that shows on the dark above the letters), lit per frame by a
 * horizontal gradient, plus the dust a landing kicks up off the letters.
 */

import { lightStops, upperEdges } from "./edges";

export interface EdgeMasks {
  crisp: HTMLCanvasElement;
  halo: HTMLCanvasElement;
  /** The masks' size (CSS px) and where the logo's ink box sits in them. */
  width: number;
  height: number;
  padX: number;
  padY: number;
}

export function buildEdgeMasks(alpha: ArrayLike<number>, w: number, h: number, padX: number, padY: number): EdgeMasks | null {
  const width = Math.round(w + padX * 2);
  const height = Math.round(h + padY * 2);
  const crisp = document.createElement("canvas");
  crisp.width = width;
  crisp.height = height;
  const cctx = crisp.getContext("2d");
  if (!cctx || w < 1 || h < 1) return null;
  const mask = upperEdges(alpha, w, h);
  const img = cctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    img.data[i * 4] = 255;
    img.data[i * 4 + 1] = 255;
    img.data[i * 4 + 2] = 255;
    img.data[i * 4 + 3] = mask[i];
  }
  cctx.putImageData(img, Math.round(padX), Math.round(padY));
  const halo = document.createElement("canvas");
  halo.width = width;
  halo.height = height;
  const hctx = halo.getContext("2d");
  if (!hctx) return null;
  // A soft glow rising off the edges (blur where the canvas filter exists; a stack of offsets otherwise).
  const canFilter = typeof (hctx as unknown as Record<string, unknown>).filter === "string";
  if (canFilter) {
    hctx.filter = "blur(4px)";
    hctx.drawImage(crisp, 0, -2);
    hctx.drawImage(crisp, 0, -3);
    hctx.filter = "blur(9px)";
    hctx.drawImage(crisp, 0, -5);
    hctx.filter = "none";
  } else {
    for (let k = 1; k <= 6; k++) {
      hctx.globalAlpha = 0.22;
      hctx.drawImage(crisp, 0, -k);
    }
    hctx.globalAlpha = 1;
  }
  return { crisp, halo, width, height, padX, padY };
}

export interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
  r: number;
}

/** Moves the dust (mask space) and drops the spent motes. */
export function stepMotes(motes: Mote[], dt: number, now: number): Mote[] {
  for (const m of motes) {
    m.vx *= Math.exp(-2.6 * dt);
    m.vy = m.vy * Math.exp(-1.8 * dt) + 70 * dt;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
  }
  return motes.filter((m) => now - m.born < m.life);
}

/**
 * Repaints the light canvas (CSS size = the masks' size, already scaled for
 * its pixel ratio): edges lit by `light(x)` (x in mask space, 0..1), then dust.
 */
export function drawLogoLight(ctx: CanvasRenderingContext2D, masks: EdgeMasks, light: (x: number) => number, motes: readonly Mote[], now: number): void {
  const { width, height } = masks;
  ctx.clearRect(0, 0, width, height);
  const stops = lightStops(width, light, 8);
  if (stops.some((s) => s.alpha > 0.01)) {
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(masks.halo, 0, 0, width, height);
    ctx.drawImage(masks.halo, 0, 0, width, height);
    ctx.drawImage(masks.crisp, 0, 0, width, height);
    ctx.globalCompositeOperation = "source-in";
    const g = ctx.createLinearGradient(0, 0, width, 0);
    for (const s of stops) g.addColorStop(s.offset, `rgba(176, 218, 255, ${s.alpha.toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "source-over";
  }
  for (const m of motes) {
    const u = (now - m.born) / m.life;
    if (u < 0 || u > 1) continue;
    const a = Math.sin(Math.PI * Math.min(1, u * 1.6)) * (1 - u) * 0.55;
    ctx.fillStyle = `rgba(206, 204, 198, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r * (1 + u * 1.4), 0, Math.PI * 2);
    ctx.fill();
  }
}
