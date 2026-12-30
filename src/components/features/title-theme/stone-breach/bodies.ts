/** What a piece of the wall can do: sit, work loose, fly, lie on the ground, and come back to its place. */
import { clamp } from "../kit";
import type { Piece } from "./masonry";

export type Mode = "rest" | "wait" | "fly" | "lie" | "sink" | "gone" | "back";
type Four = [number, number, number, number];

export interface Body {
  mode: Mode;
  /** Way from its place. */
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  q: Four;
  wx: number;
  wy: number;
  wz: number;
  /** Seconds in this mode; seconds to wait before it starts. */
  t: number;
  wait: number;
  /** How far it has worked loose, and how far it should. */
  loose: number;
  want: number;
  /** Lies there from the first moment and stays. */
  rubble: boolean;
  /** Where it comes from on its way back. */
  from: [number, number, number, number];
  lasts: number;
  /** Goes into the ground first, before it comes back up as part of its block. */
  sinks: boolean;
  /** Stands at the edge of a hole: its broken side is open to the eye, light no longer shines out of a joint there. */
  bare: boolean;
  /** Its own small lean, -1..1. */
  lean: number;
}

export function restingBody(lean: number): Body {
  return { mode: "rest", x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, q: [0, 0, 0, 1], wx: 0, wy: 0, wz: 0, t: 0, wait: 0, loose: 0, want: 0, rubble: false, from: [0, 0, 0, 0], lasts: 0.8, sinks: false, bare: false, lean };
}

/** Turns `q` on by the angular speed `w` for `dt`. */
export function spin(q: Four, wx: number, wy: number, wz: number, dt: number): void {
  const [x, y, z, w] = q;
  const h = dt / 2;
  q[0] = x + h * (wx * w + wy * z - wz * y);
  q[1] = y + h * (wy * w + wz * x - wx * z);
  q[2] = z + h * (wz * w + wx * y - wy * x);
  q[3] = w + h * (-wx * x - wy * y - wz * z);
  const n = 1 / Math.hypot(...q);
  for (let i = 0; i < 4; i++) q[i] *= n;
}

export interface Ground {
  /** Height of the floor and of its edge out of sight, gravity. */
  floor: number;
  fall: number;
}

/** One step of a flying piece. True when it has just struck the ground hard. */
export function fly(b: Body, p: Piece, g: Ground, dt: number, end: number): boolean {
  b.vy += g.fall * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  spin(b.q, b.wx, b.wy, b.wz, dt);
  let struck = false;
  const low = p.y + b.y + p.r * 0.62;
  if (low > g.floor && p.z + b.z < 30 && p.z + b.z > -160) {
    b.y -= low - g.floor;
    if (b.vy > 160) struck = true;
    b.vy = b.vy > 60 ? -b.vy * 0.24 : 0;
    b.vx = b.vx * 0.55 - b.wz * 2;
    b.vz *= 0.4;
    b.wx *= 0.45;
    b.wy *= 0.45;
    b.wz = b.wz * 0.4 + b.vx * 0.012;
    if (Math.abs(b.vy) < 8 && Math.hypot(b.vx, b.vz) < 26 && b.t > 0.3) {
      b.mode = "lie";
      b.t = 0;
    }
  }
  if (p.y + b.y > end) {
    b.mode = "gone";
    b.t = 0;
  }
  return struck;
}

/** Slow at first, then heavy, then it sits. */
export function seat(t: number): number {
  const k = clamp(t, 0, 1);
  return 1 - (1 - k) * (1 - k) * (1 - k) * (1 + 3 * k * 0.35);
}

/** Writes 12 numbers for the shader. */
export function write(out: Float32Array, o: number, p: Piece, b: Body): void {
  const shown = b.mode === "gone" || (b.mode === "back" && b.wait > 0 && !b.sinks) ? 0 : 1;
  const loose = b.mode === "rest" || b.mode === "wait" || b.mode === "back" ? b.loose : 0;
  out[o] = p.x;
  out[o + 1] = p.y;
  out[o + 2] = p.z;
  out[o + 3] = shown * (1 - 0.085 * loose);
  out[o + 4] = b.x + b.lean * loose * 0.8;
  out[o + 5] = b.y + Math.abs(b.lean) * loose * 0.9;
  out[o + 6] = b.z + loose * (1.5 + 3 * b.lean);
  out[o + 7] = b.bare ? 0 : loose;
  const k = b.lean * loose * 0.022;
  out[o + 8] = b.q[0] + k;
  out[o + 9] = b.q[1] - k;
  out[o + 10] = b.q[2] + k * 0.6;
  out[o + 11] = b.q[3];
}
