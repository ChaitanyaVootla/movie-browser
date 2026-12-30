/**
 * How a dry leaf moves in the air. The air holds it back when it lies flat to its way and lets it slip when it stands on
 * edge, and it keeps turning it: out of that come the swing, the tumble, the glide and the slow last metre. Pure.
 */
import { clamp } from "../kit";
import { faceOf, spin, type Quat, type Vec3 } from "./turn";

export const enum State {
  Rest,
  Fly,
  Land,
  Whirl,
}

export interface Leaf {
  x: number;
  y: number;
  /** Depth 0..1, and its speed in px. */
  d: number;
  vx: number;
  vy: number;
  vz: number;
  q: Quat;
  wx: number;
  wy: number;
  wz: number;
  state: State;
  /** Seconds in this state; negative: it starts later. */
  age: number;
  /** Its resting place, -1 while it has none. */
  slot: number;
  /** How long it still flies as part of the clump that was thrown. */
  load: number;
  /** 0..1 trembling in its place, and how far the wind has pushed it there. */
  stir: number;
  ox: number;
  oy: number;
  ovx: number;
  ovy: number;
  /** Held by the hand: where in the bunch. */
  held: boolean;
  hx: number;
  hy: number;
  /** Shade by the leaves on top of it, 1 = open. */
  shade: number;
  /** Its own nature. */
  tile: number;
  size: number;
  cup: number;
  bend: number;
  warm: number;
  phase: number;
  /** Turning round its own stalk, and over its edge. */
  twirl: number;
  /** How much the air holds it: 1 = as most. */
  light: number;
  tumble: number;
  /** Where it goes in the column: angle, height, distance. */
  a: number;
  h: number;
  r: number;
  /** On its way out of the picture, to come back from above: to the left -1, to the right 1, else 0. */
  out: number;
  /** How often it came back like that. */
  tries: number;
  /** The shade it goes to. */
  want: number;
}

/** px per second squared at scale 1. A thrown leaf is light: it falls slower than a stone would. */
const FALL = 540;
/** Depth 0..1 in px. */
export const DEEP = 280;
const face: Vec3 = [0, 0, 1];

/** One step in the air. `wx`, `wy`: the wind there. */
export function fly(p: Leaf, dt: number, s: number, windX: number, windY: number): void {
  const q = p.q;
  faceOf(q, face);
  const nx = face[0];
  const ny = face[1];
  const nz = face[2];
  const rx = p.vx - windX;
  const ry = p.vy - windY;
  const rz = p.vz;
  const speed = Math.sqrt(rx * rx + ry * ry + rz * rz);
  const flat = rx * nx + ry * ny + rz * nz;
  // Leaves thrown in a clump take the air along with them; it lets go of them bit by bit.
  p.load = Math.max(0, p.load - dt);
  const grip = p.load > 0 ? Math.max(0.05, 1 - p.load * 3.2) : 1;
  const broad = (0.031 * p.light * grip * speed * dt) / s;
  const edge = (0.0034 * grip * speed * dt) / s;
  const hold = (flat * broad) / (1 + broad);
  const slip = edge / (1 + edge);
  p.vx -= hold * nx + (rx - flat * nx) * slip;
  p.vy -= hold * ny + (ry - flat * ny) * slip - FALL * s * dt;
  p.vz -= hold * nz + (rz - flat * nz) * slip + p.vz * Math.min(1, 1.2 * dt);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.d = clamp(p.d + (p.vz * dt) / (DEEP * s), 0.02, 1.1);
  // The air turns it flat to its way; it overshoots, and swings.
  const push = (Math.min(1.6, (speed / (190 * s)) ** 2) * 42 * grip * flat) / (speed * speed + 1);
  p.wx += (ny * rz - nz * ry) * push * dt * 1;
  p.wy += (nz * rx - nx * rz) * push * dt * 1;
  p.wz += (nx * ry - ny * rx) * push * dt * 1;
  // And each leaf has its own twist.
  const live = Math.min(1, speed / (120 * s));
  const over = p.tumble * live * dt;
  p.wx += over * Math.cos(p.phase) + nx * p.twirl * live * dt;
  p.wy += over * 0.35 * Math.sin(p.phase) + ny * p.twirl * live * dt;
  p.wz += nz * p.twirl * live * dt;
  const keep = Math.exp(-(p.load > 0 ? 0.5 : 2.1) * dt);
  p.wx = clamp(p.wx * keep, -16, 16);
  p.wy = clamp(p.wy * keep, -16, 16);
  p.wz = clamp(p.wz * keep, -16, 16);
  spin(q, p.wx, p.wy, p.wz, dt);
}
