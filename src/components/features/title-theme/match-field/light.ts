/**
 * The fire's light, on a coarse net over the page: each cell says how much burns at that place on the ground. Everything that is
 * lit (matches, ground, haze, letters) reads this one net. It follows the fire softly and may only rise at a set speed, so
 * whatever somebody does, no part of the page can flash with it.
 */
import { BURNING, type Crowd } from "./crowd";

export const NET = { w: 40, h: 20 };
/** Share of full light it may gain in a second, and how slowly it lets go. */
export const RISE = 1.5;
const FALL = 0.45;

export interface LightNet {
  /** 0..1 per cell, what the shaders get; rows from the top. */
  now: Float32Array;
  goal: Float32Array;
  spare: Float32Array;
  /** All of it together, 0..1. */
  all: number;
  /** Px of the page the net covers. */
  width: number;
  height: number;
}

export function createNet(width: number, height: number): LightNet {
  const n = NET.w * NET.h;
  return { now: new Float32Array(n), goal: new Float32Array(n), spare: new Float32Array(n), all: 0, width, height };
}

/** Evens out along one axis (stride `d`), rows of `len`. */
function soften(a: Float32Array, b: Float32Array, len: number, rows: number, d: number, jump: number): void {
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < len; k++) {
      const o = r * jump + k * d;
      const l = k > 0 ? a[o - d] : 0;
      const h = k < len - 1 ? a[o + d] : 0;
      const ll = k > 1 ? a[o - 2 * d] : 0;
      const hh = k < len - 2 ? a[o + 2 * d] : 0;
      b[o] = a[o] * 0.36 + (l + h) * 0.24 + (ll + hh) * 0.08;
    }
  }
}

export function stepNet(net: LightNet, c: Crowd, tall: { x: number; y: number; w: number } | null, dt: number, low = 0): void {
  const { goal, spare, now } = net;
  goal.fill(0);
  const put = (x: number, y: number, w: number) => {
    const u = Math.min(NET.w - 1.001, Math.max(0, (x / net.width) * NET.w - 0.5));
    const v = Math.min(NET.h - 1.001, Math.max(0, (y / net.height) * NET.h - 0.5));
    const i = Math.floor(u);
    const j = Math.floor(v);
    const a = u - i;
    const b = v - j;
    const o = j * NET.w + i;
    goal[o] += w * (1 - a) * (1 - b);
    goal[o + 1] += w * a * (1 - b);
    goal[o + NET.w] += w * (1 - a) * b;
    goal[o + NET.w + 1] += w * a * b;
  };
  for (let i = 0; i < c.n; i++) {
    const g = c.glow[i];
    if (g <= 0) continue;
    const p = c.sticks[i];
    const size = p.s / 105;
    put(p.x, p.y, (c.mode[i] === BURNING ? (0.3 + 0.7 * c.flame[i]) * (1 - 0.88 * low) + 0.3 * c.hiss[i] * (c.flare[i] > 0 ? 1 : 0) : 0.012 * g) * size * size);
  }
  if (tall && tall.w > 0) put(tall.x, tall.y, tall.w * 16);
  for (let pass = 0; pass < 2; pass++) {
    soften(goal, spare, NET.w, NET.h, 1, NET.w);
    soften(spare, goal, NET.h, NET.w, NET.w, 1);
  }
  // More fire gives more light, ever less so.
  const area = ((net.width / NET.w) * (net.height / NET.h)) / 600;
  const up = RISE * dt;
  const down = 1 - Math.exp(-dt / FALL);
  let sum = 0;
  for (let i = 0; i < now.length; i++) {
    const want = 1 - Math.exp((-goal[i] * 1.9) / area);
    const gap = want - now[i];
    now[i] += gap > 0 ? Math.min(gap * (1 - Math.exp(-dt / 0.12)), up) : gap * down;
    if (now[i] < 0.002 && want < 0.002) now[i] = 0;
    sum += now[i];
  }
  net.all = sum / now.length;
}

/** The light at a place on the page (px), as a shader reads it. */
export function lightAt(net: LightNet, x: number, y: number): number {
  const u = Math.min(NET.w - 1.001, Math.max(0, (x / net.width) * NET.w - 0.5));
  const v = Math.min(NET.h - 1.001, Math.max(0, (y / net.height) * NET.h - 0.5));
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [a, b] = [u - i, v - j];
  const o = j * NET.w + i;
  const { now } = net;
  return (now[o] * (1 - a) + now[o + 1] * a) * (1 - b) + (now[o + NET.w] * (1 - a) + now[o + NET.w + 1] * a) * b;
}
