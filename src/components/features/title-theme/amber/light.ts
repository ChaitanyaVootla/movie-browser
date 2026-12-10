/**
 * The light behind the stone: where it is, how strong, and the path it takes
 * when it passes on its own. Pure; unit-tested.
 */

import { clamp, lerp, smoothstep } from "../kit/geometry";

export interface Light {
  /** Position (layer px) and where it is heading. */
  x: number;
  y: number;
  tx: number;
  ty: number;
  /** Strength 0..1 and its goal. */
  i: number;
  ti: number;
  /** How wide it opens (1 = the usual reach; a flare goes above). */
  k: number;
  tk: number;
}

export const createLight = (x: number, y: number): Light => ({ x, y, tx: x, ty: y, i: 0, ti: 0, k: 1, tk: 1 });

/** Eases the light toward its goals: position in `tau` seconds, strength a little slower. Returns true while it still moves. */
export function stepLight(l: Light, dt: number, tau = 0.11): boolean {
  const a = 1 - Math.exp(-dt / tau);
  const b = 1 - Math.exp(-dt / (l.ti > l.i ? 0.16 : 0.34)); // comes up quickly, dies slowly
  const c = 1 - Math.exp(-dt / 0.3);
  l.x += (l.tx - l.x) * a;
  l.y += (l.ty - l.y) * a;
  l.i += (l.ti - l.i) * b;
  l.k += (l.tk - l.k) * c;
  const moving = Math.abs(l.tx - l.x) > 0.2 || Math.abs(l.ty - l.y) > 0.2 || Math.abs(l.ti - l.i) > 0.004 || Math.abs(l.tk - l.k) > 0.004;
  if (!moving) {
    l.x = l.tx;
    l.y = l.ty;
    l.i = l.ti;
    l.k = l.tk;
  }
  return moving;
}

/** How much of the light is behind the stone: 1 with the light on its centre, 0 from `far` stone widths away. */
export function behind(l: { x: number; y: number }, sx: number, sy: number, W: number, far = 1.25): number {
  return 1 - smoothstep(0.25 * W, far * W, Math.hypot(l.x - sx, l.y - sy));
}

export interface Pass {
  t0: number;
  /** Seconds. */
  dur: number;
  /** Start and end offsets from the stone's centre, in stone widths. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** How far the path bows, in stone widths. */
  bow: number;
}

/** A pass of the light on its own: from one side to the other, slowing behind the stone. */
export function passAt(p: Pass, now: number, sx: number, sy: number, W: number): { x: number; y: number; i: number; done: boolean } {
  const t = clamp((now - p.t0) / (p.dur * 1000), 0, 1);
  // Lingers in the middle: an S-curve of an S-curve is steep at the ends and slow at the centre.
  const u = t < 0.5 ? 0.5 * Math.pow(2 * t, 0.6) : 1 - 0.5 * Math.pow(2 * (1 - t), 0.6);
  const x = sx + lerp(p.x0, p.x1, u) * W;
  const y = sy + (lerp(p.y0, p.y1, u) + p.bow * Math.sin(Math.PI * u)) * W;
  const i = smoothstep(0, 0.16, t) * (1 - smoothstep(0.84, 1, t));
  return { x, y, i, done: t >= 1 };
}

/** The flare after a click: the light opens wide and breathes twice, then settles. `t` in seconds since the click. */
export function flare(t: number, hold: number): { k: number; i: number; done: boolean } {
  if (t >= hold) return { k: 1, i: 1, done: true };
  const breathe = 0.12 * Math.sin((t / hold) * Math.PI * 4) * (1 - t / hold);
  return { k: 1.55 + breathe, i: 1, done: false };
}
