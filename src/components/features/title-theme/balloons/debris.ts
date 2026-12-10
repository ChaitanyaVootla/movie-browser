/**
 * The bunch's loose bits: strings as chains of points (an escaped balloon's
 * trailing string, a popped balloon's limp one that drapes over the letters)
 * and the scraps of latex a pop throws. Pure (no DOM).
 */

import type { BalloonScene } from "./layout";
import { profileTop } from "./layout";

/** A string as a chain of points (an escaped balloon's trailing string, a popped balloon's limp one). */
export interface Chain {
  xs: Float32Array;
  ys: Float32Array;
  px: Float32Array;
  py: Float32Array;
  seg: number;
}

export interface Scrap {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  size: number;
  color: number;
  t: number;
  life: number;
  /** Shape: 5 radii shares. */
  shape: number[];
}

export interface Limp {
  chain: Chain;
  t: number;
  life: number;
}

export function makeChain(x0: number, y0: number, x1: number, y1: number, n: number): Chain {
  const xs = new Float32Array(n);
  const ys = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    xs[i] = x0 + (x1 - x0) * k;
    ys[i] = y0 + (y1 - y0) * k;
  }
  return { xs, ys, px: xs.slice(), py: ys.slice(), seg: Math.hypot(x1 - x0, y1 - y0) / (n - 1) };
}

export function stepChain(c: Chain, dt: number, g: number, drag: number, pin: { x: number; y: number } | null, scene: BalloonScene, drape: boolean): void {
  const n = c.xs.length;
  const damp = Math.exp(-drag * dt);
  for (let i = pin ? 1 : 0; i < n; i++) {
    const vx = (c.xs[i] - c.px[i]) * damp;
    const vy = (c.ys[i] - c.py[i]) * damp;
    c.px[i] = c.xs[i];
    c.py[i] = c.ys[i];
    c.xs[i] += vx;
    c.ys[i] += vy + g * dt * dt;
  }
  for (let it = 0; it < 3; it++) {
    if (pin) {
      c.xs[0] = pin.x;
      c.ys[0] = pin.y;
    }
    for (let i = 0; i < n - 1; i++) {
      const dx = c.xs[i + 1] - c.xs[i];
      const dy = c.ys[i + 1] - c.ys[i];
      const d = Math.hypot(dx, dy) || 1e-6;
      const k = (d - c.seg) / d;
      if (pin && i === 0) {
        c.xs[i + 1] -= dx * k;
        c.ys[i + 1] -= dy * k;
      } else {
        c.xs[i] += dx * k * 0.5;
        c.ys[i] += dy * k * 0.5;
        c.xs[i + 1] -= dx * k * 0.5;
        c.ys[i + 1] -= dy * k * 0.5;
      }
    }
    if (drape) {
      // A limp string lies on the letters' top edge instead of falling through them.
      for (let i = 1; i < n; i++) {
        const top = profileTop(scene.profile, c.xs[i]) - 1;
        if (c.ys[i] > top && c.ys[i] - top < scene.r * 2) {
          c.ys[i] = top;
          c.px[i] = c.xs[i] - (c.xs[i] - c.px[i]) * 0.6;
        }
      }
    }
  }
}
