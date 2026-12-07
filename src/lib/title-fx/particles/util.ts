import type { Env, P, Rgb3 } from "./types";

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
export const rgba = ([r, g, b]: Rgb3, a: number) => `rgba(${r},${g},${b},${a})`;
export const mix = (a: Rgb3, b: Rgb3, t: number): Rgb3 => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];
export const WHITE: Rgb3 = [255, 255, 255];
export const BLACK: Rgb3 = [0, 0, 0];
export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];

/** 0 at the ends of a life, 1 in the middle: fades particles in and out. */
export function lifeFade(p: P, edgeIn: number, edgeOut = edgeIn): number {
  const k = p.age / p.life;
  return clamp(Math.min(k / edgeIn, (1 - k) / edgeOut), 0, 1);
}

/**
 * A horizontal spawn position for the kind's zone. Stage kinds gather in the
 * blank space around the title (desktop: the left ~55%, the stage mask fades
 * them onto the picture); full kinds and phones use the whole width.
 */
export function zoneX(env: Env, pad = 0, reach = 0.58): number {
  if (env.zone === "stage" && env.desktop) return rand(-pad, env.w * reach);
  return rand(-pad, env.w + pad);
}

/** A vertical position inside the zone's band (fractions of that band). */
export function zoneY(env: Env, from = 0, to = 1): number {
  const top = env.bandTop;
  return top + (env.h - top) * rand(from, to);
}

/**
 * Master opacity for the canvas being drawn (the scroll exit fades it). The
 * engine sets it before each frame; drawAt/drawRot and the kinds' direct
 * globalAlpha writes multiply by it.
 */
export const master = { alpha: 1 };

/** Wraps x around the canvas with a margin. */
export function wrapX(p: P, w: number, pad: number) {
  if (p.x < -pad) p.x += w + pad * 2;
  else if (p.x > w + pad) p.x -= w + pad * 2;
}

/** A square sprite centered on (x, y), no rotation: the cheapest draw. */
export function drawAt(g: CanvasRenderingContext2D, img: CanvasImageSource | null, x: number, y: number, size: number, alpha: number) {
  const a = alpha * master.alpha;
  if (a <= 0.004 || !img) return;
  g.globalAlpha = a > 1 ? 1 : a;
  g.drawImage(img, x - size / 2, y - size / 2, size, size);
}

/**
 * A rotated, scaled sprite centered on (x, y). One setTransform instead of
 * save/translate/rotate/restore, then the base transform is put back.
 */
export function drawRot(
  g: CanvasRenderingContext2D,
  dpr: number,
  img: CanvasImageSource | null,
  x: number,
  y: number,
  sw: number,
  sh: number,
  rot: number,
  alpha: number,
  sx = 1,
  sy = 1
) {
  const a = alpha * master.alpha;
  if (a <= 0.004 || !img) return;
  const c = Math.cos(rot) * dpr;
  const s = Math.sin(rot) * dpr;
  g.globalAlpha = a > 1 ? 1 : a;
  g.setTransform(c * sx, s * sx, -s * sy, c * sy, x * dpr, y * dpr);
  g.drawImage(img, -sw / 2, -sh / 2, sw, sh);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}
