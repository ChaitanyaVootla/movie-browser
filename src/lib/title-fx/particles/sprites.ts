/**
 * Sprite builders. Everything here is drawn ONCE per page into small
 * offscreen canvases; the frame loop only ever calls drawImage on them.
 * Blur is baked in (gaussian-profile gradients, a pre-blurred copy for
 * out-of-focus particles), never shadowBlur or filter per frame.
 */

import { createNoise, fbm2 } from "./noise";
import type { Rgb3 } from "./types";
import { WHITE, clamp, mix, rgba, smooth } from "./util";

export function makeCanvas(w: number, h: number, draw?: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const g = c.getContext("2d");
  if (g && draw) draw(g);
  return c;
}

/**
 * A round glow with a gaussian falloff (no visible edge, unlike a 3-stop
 * gradient). `sharp` narrows it; `hot` whitens the center like an
 * over-exposed light source.
 */
export function glow(color: Rgb3, size = 64, sharp = 5, hot = 0.5, peak = 1): HTMLCanvasElement {
  return makeCanvas(size, size, (g) => {
    const r = size / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    const floor = Math.exp(-sharp);
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const x = i / steps;
      const a = (Math.exp(-sharp * x * x) - floor) / (1 - floor);
      const col = mix(color, WHITE, hot * Math.max(0, 1 - x * 3));
      grad.addColorStop(x, rgba(col, +(a * peak).toFixed(4)));
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  });
}

/**
 * An out-of-focus highlight, the way a lens renders it: a flat disk with a
 * soft edge and a slightly brighter rim (not a glow with a hot center).
 */
export function bokeh(color: Rgb3, size = 96, fill = 0.55, rim = 0.68, soft = 0.18): HTMLCanvasElement {
  return makeCanvas(size, size, (g) => {
    const r = size / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    const edge = 1 - soft;
    grad.addColorStop(0, rgba(color, fill * 0.8));
    grad.addColorStop(edge * 0.7, rgba(color, fill));
    grad.addColorStop(edge - soft * 0.6, rgba(mix(color, WHITE, 0.15), rim));
    grad.addColorStop(edge, rgba(color, rim * 0.55));
    grad.addColorStop(1, rgba(color, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  });
}

let filterSupport: boolean | null = null;
function canFilter(g: CanvasRenderingContext2D): boolean {
  if (filterSupport === null) {
    g.filter = "blur(1px)";
    filterSupport = g.filter === "blur(1px)";
    g.filter = "none";
  }
  return filterSupport;
}

/**
 * A blurred copy (same size) for depth of field. Uses the canvas filter
 * once at bake time; where that is missing (Safari) it averages shifted
 * copies with additive blending, which is an exact box-ish blur.
 */
export function softened(src: HTMLCanvasElement, radius: number): HTMLCanvasElement {
  return makeCanvas(src.width, src.height, (g) => {
    if (canFilter(g)) {
      g.filter = `blur(${radius}px)`;
      g.drawImage(src, 0, 0);
      g.filter = "none";
      return;
    }
    const taps = 16;
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 1 / (taps + 1);
    g.drawImage(src, 0, 0);
    for (let i = 0; i < taps; i++) {
      const a = (i / taps) * Math.PI * 2;
      const d = radius * (i % 2 ? 1 : 0.55);
      g.drawImage(src, Math.cos(a) * d, Math.sin(a) * d);
    }
  });
}

/**
 * A motion-blurred streak, vertical: faint tail at the top, the head near
 * the bottom. Drawn rotated along the velocity.
 */
export function streak(color: Rgb3, w = 8, h = 128, coreWidth = 0.35, head = 0.86): HTMLCanvasElement {
  return makeCanvas(w, h, (g) => {
    const lay = (width: number, alpha: number) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, rgba(color, 0));
      grad.addColorStop(head * 0.55, rgba(color, alpha * 0.35));
      grad.addColorStop(head, rgba(mix(color, WHITE, 0.3), alpha));
      grad.addColorStop(1, rgba(color, 0));
      g.fillStyle = grad;
      g.fillRect((w - width) / 2, 0, width, h);
    };
    lay(w, 0.25);
    lay(w * 0.6, 0.45);
    lay(Math.max(1, w * coreWidth), 1);
  });
}

export interface CloudOptions {
  w: number;
  h: number;
  color: Rgb3;
  /** Color of the unlit underside. */
  shade?: Rgb3;
  seed: number;
  /** Feature count across the sprite. */
  scale?: number;
  /** Horizontal stretch of the features (>1 = long banks). */
  stretch?: number;
  /** Density threshold: higher = fewer, more separate chunks. */
  threshold?: number;
  /** Edge softness of each chunk. */
  softness?: number;
  /** Domain warp: curls and tendrils. */
  warp?: number;
  /** How strongly the top of each billow is lit. */
  light?: number;
  /** Peak opacity. */
  opacity?: number;
  /** Bottom-heavy bank (fog) instead of a round puff. */
  bank?: boolean;
  /** Detail octaves: few = soft billows, many = crinkled (avoid above 4). */
  octaves?: number;
}

/**
 * A cloud of fog or smoke: domain-warped fractal noise, eroded at the edges
 * (so the outline breaks into chunks instead of fading as a smooth ellipse),
 * then lit from above using the density gradient so each billow has a
 * bright crown and a darker belly. About 5ms for a 256x112 sprite.
 */
export function cloudTexture(o: CloudOptions): HTMLCanvasElement {
  const { w, h, color, seed } = o;
  const shade = o.shade ?? mix(color, [40, 44, 56], 0.45);
  const scale = o.scale ?? 3;
  const stretch = o.stretch ?? 1;
  const threshold = o.threshold ?? 0.45;
  const softness = o.softness ?? 0.25;
  const warp = o.warp ?? 0.6;
  const light = o.light ?? 0.6;
  const opacity = o.opacity ?? 1;
  const octaves = o.octaves ?? 4;
  const n = createNoise(seed);
  const dens = new Float32Array(w * h);
  // Isotropic features at stretch 1, whatever the sprite's aspect ratio.
  const xScale = (scale * (w / h)) / stretch;
  for (let y = 0; y < h; y++) {
    const ny = y / h;
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const u = nx * xScale;
      const v = ny * scale;
      const qx = fbm2(n, u * 0.6 + 1.7, v * 0.6 + 9.2, 2);
      const qy = fbm2(n, u * 0.6 + 8.3, v * 0.6 + 2.8, 2);
      const f = clamp(0.5 + 0.8 * fbm2(n, u + warp * qx, v + warp * qy, octaves, 0.5), 0, 1);
      // Envelope: a round puff, or a bank that is fullest low in the middle.
      const dx = (nx - 0.5) * 2;
      let env: number;
      if (o.bank) {
        const vy = ny < 0.62 ? (0.62 - ny) / 0.62 : (ny - 0.62) / 0.38;
        env = clamp(1 - (dx * dx * 0.85 + vy * vy), 0, 1);
      } else {
        const dy = (ny - 0.5) * 2;
        env = clamp(1 - (dx * dx + dy * dy), 0, 1);
      }
      // Noise and envelope add: the envelope gives the mass, the noise
      // breaks its outline into lumps (instead of a smooth ellipse fade).
      const d = smooth(threshold, threshold + softness, f * 0.75 + env * 0.75 - 0.5);
      dens[y * w + x] = d * smooth(0, 0.12, env);
    }
  }
  const c = makeCanvas(w, h);
  const g = c.getContext("2d");
  if (!g) return c;
  const img = g.createImageData(w, h);
  const off = Math.max(2, Math.round(h * 0.04));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const d = dens[i];
      const up = y >= off ? dens[i - off * w] : 0;
      // Lit where density rises going down (the crown of a billow).
      const lit = clamp(0.6 + (d - up) * 1.2 * light + (0.5 - y / h) * 0.3 * light, 0, 1);
      const k = i * 4;
      img.data[k] = shade[0] + (color[0] - shade[0]) * lit;
      img.data[k + 1] = shade[1] + (color[1] - shade[1]) * lit;
      img.data[k + 2] = shade[2] + (color[2] - shade[2]) * lit;
      img.data[k + 3] = Math.round(d * 255 * opacity);
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** A small soft "puff" of smoke with internal wisps, for emitter-built smoke. */
export function puffTexture(color: Rgb3, seed: number, size = 96): HTMLCanvasElement {
  return cloudTexture({
    w: size,
    h: size,
    color,
    shade: mix(color, [96, 100, 110], 0.4),
    seed,
    scale: 1.4,
    threshold: 0.1,
    softness: 0.7,
    warp: 0.4,
    light: 0.3,
    octaves: 3,
  });
}

/**
 * Textures that take milliseconds to bake (noise clouds) are queued and
 * built a few per frame by the engine, so starting an atmosphere never
 * blocks the main thread for long. `get()` is null until built.
 */
export interface Lazy {
  get(): HTMLCanvasElement | null;
}
const lazyQueue: (() => void)[] = [];
export function lazy(build: () => HTMLCanvasElement): Lazy {
  let built: HTMLCanvasElement | null = null;
  lazyQueue.push(() => {
    if (!built) built = build();
  });
  return { get: () => built };
}
/** Builds queued textures until the time budget is spent (at least one). */
export function pumpLazy(budgetMs: number) {
  const t0 = performance.now();
  while (lazyQueue.length) {
    const job = lazyQueue.shift();
    if (job) job();
    if (performance.now() - t0 >= budgetMs) break;
  }
}
