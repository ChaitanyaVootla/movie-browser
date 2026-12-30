/**
 * The oranges, pure. World units: the floor is y = 0, x runs right, z towards the viewer.
 * They roll without slipping on dead rolling friction, knock into each other dully, and rock
 * a little before they lie still (no orange is a ball).
 */
import { clamp } from "../kit";

export const R = 0.31;
/** Object to world rotation, row-major (which is what the shader wants as a column-major world to object matrix). */
export type Mat3 = number[];

export interface Orange {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  m: Mat3;
  /** Lies where it was put until something sends it off. */
  held: boolean;
  /** Its leaf chocks it: it only rocks in its place. */
  leafed: boolean;
  /** Where it is rocking to rest; null while it rolls. */
  bed: { x: number; z: number } | null;
  /** Seconds it has hardly moved; after `CALM` it sleeps (two that lean on each other never reach their beds). */
  calm: number;
}
export interface Orchard {
  oranges: Orange[];
  /** How many have fallen since the light was last right (the one that rolls out by itself counts). */
  fallen: number;
  /** Seconds since the third fell; -1 = the light is steady. */
  dark: number;
  /** Where the first one comes to rest; the title's last letter stops anything beyond it. */
  stop: number;
  /** The bag gives a little as one leaves: 0..1. */
  sag: number;
}
/** x of the bag's mouth; the first orange ends at x = 0 (nearer on phones: `stop`). */
export const MOUTH = 1.36;
const G = 11;
const ROLL = 0.62;
const CALM = 0.25;
/** The breath of darkness: down, held, back. */
export const DARK = { down: 0.9, hold: 0.75, up: 1.7 } as const;
export const DARK_S = DARK.down + DARK.hold + DARK.up;

export function rotate(m: Mat3, ax: number, ay: number, az: number, angle: number): Mat3 {
  const l = Math.hypot(ax, ay, az);
  if (l < 1e-9 || angle === 0) return m;
  const [x, y, z] = [ax / l, ay / l, az / l];
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const t = 1 - c;
  const q = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
  const out: number[] = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out.push(q[i * 3] * m[j] + q[i * 3 + 1] * m[3 + j] + q[i * 3 + 2] * m[6 + j]);
  return out;
}
const turned = (a: number, b: number, c: number): Mat3 => rotate(rotate(rotate([1, 0, 0, 0, 1, 0, 0, 0, 1], 0, 1, 0, a), 1, 0, 0, b), 0, 0, 1, c);

/** 0 rolls out, 1 is on top of the heap in the mouth, 2 is under it, 3 lies just outside, 4 is deep in the bag. */
const START: [number, number, number, number, Mat3][] = [
  [0, R, 0.1, R, turned(0.5, 0.9, 0.5)],
  [MOUTH + 0.05, 0.86, -0.06, R * 0.94, turned(0.3, 0.5, -0.75)],
  [MOUTH + 0.04, R, 0.1, R * 1.02, turned(1.3, 2.2, 0.4)],
  [MOUTH - 0.52, R * 0.96, -0.46, R * 0.96, turned(0.2, 0.62, 0.42)],
  [MOUTH + 0.52, R, -0.22, R, turned(2, 1.1, 0.8)],
];
const LEAFED = 3;
const make = ([x, y, z, r, m]: (typeof START)[number], i: number): Orange => {
  const held = i !== 0 && i !== LEAFED;
  return { x, y, z, vx: 0, vy: 0, vz: 0, r, m, held, leafed: i === LEAFED, bed: held ? null : { x, z }, calm: 0 };
};

/** `rolling` = the first one still has to come out of the bag; false = everything already lies still. */
export function createOrchard(rolling: boolean, stop = 0): Orchard {
  const o: Orchard = { oranges: START.map(make), fallen: 1, dark: -1, stop, sag: 0 };
  o.oranges[0].x += stop;
  if (o.oranges[0].bed) o.oranges[0].bed.x += stop;
  if (rolling) rollOut(o);
  return o;
}
function rollOut(o: Orchard): void {
  const a = o.oranges[0];
  // It must end at `stop` whatever the friction: run the film backwards from there.
  const from = (MOUTH - 0.98) * (1 - 0.6 * o.stop);
  Object.assign(a, { x: o.stop + from, z: 0.24, vx: -Math.sqrt(2 * ROLL * from), vz: -0.13, bed: null });
  a.m = rotate(START[0][4], 0, 0, 1, -from / a.r);
}
/** A click: the next one falls. The third takes the light with it. */
export function drop(o: Orchard): boolean {
  if (o.dark >= 0 || o.fallen >= 3) return false;
  if (o.oranges.some((a) => !a.held && a.y > a.r + 0.05)) return false;
  o.fallen++;
  const top = o.fallen === 2;
  const a = o.oranges[top ? 1 : 2];
  a.held = false;
  a.bed = null;
  a.vx = top ? -0.7 : -1.02;
  a.vz = top ? 0.5 : 0.2;
  o.sag = 1;
  if (!top) o.dark = 0;
  return true;
}
/** How lit the room is, 1 = as it was. */
export function lightOf(o: Orchard): number {
  if (o.dark < 0) return 1;
  const t = o.dark;
  const ease = (k: number) => k * k * (3 - 2 * k);
  if (t < DARK.down) return 1 - ease(t / DARK.down);
  if (t < DARK.down + DARK.hold) return 0;
  return ease(clamp((t - DARK.down - DARK.hold) / DARK.up, 0, 1));
}
/** The pointer brushes past at (x, z): what it touches rolls away from it. */
export function nudge(o: Orchard, x: number, y: number, vx: number, reach = 0.5): boolean {
  let hit = false;
  for (const a of o.oranges) {
    if (a.held || a.y > a.r + 0.05) continue;
    const d = Math.hypot(a.x - x, a.y - y);
    if (d > a.r + reach * 0.35) continue;
    const away = Math.abs(vx) > 0.25 ? Math.sign(vx) : Math.sign(a.x - x || 1);
    const push = clamp(Math.abs(vx) * 0.16, 0.1, 0.62) * (a.leafed ? 0.5 : 1);
    if (Math.abs(a.vx) > push) continue;
    a.vx = away * push;
    a.calm = 0;
    if (!a.leafed) {
      a.vz += 0.05 * away;
      a.bed = null;
    }
    hit = true;
  }
  return hit;
}
function collide(a: Orange, b: Orange): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const d = Math.hypot(dx, dy, dz) || 1e-6;
  const gap = a.r + b.r - d - 0.004;
  if (gap <= 0) return;
  const [nx, ny, nz] = [dx / d, dy / d, dz / d];
  const wa = a.held ? 0 : a.leafed ? 0.06 : 1;
  const wb = b.held ? 0 : b.leafed ? 0.06 : 1;
  const ka = wa / (wa + wb || 1);
  const kb = wb / (wa + wb || 1);
  a.x -= nx * gap * ka;
  a.y -= ny * gap * ka;
  a.z -= nz * gap * ka;
  b.x += nx * gap * kb;
  b.y += ny * gap * kb;
  b.z += nz * gap * kb;
  // Lying against each other is a place to rest too.
  for (const [o, k] of [[a, -ka], [b, kb]] as const) {
    if (o.bed && !o.leafed) {
      o.bed.x += nx * gap * k;
      o.bed.z += nz * gap * k;
    }
  }
  const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
  if (vn >= 0) return;
  const j = -1.28 * vn;
  for (const [o, k, s] of [[a, ka, -1], [b, kb, 1]] as const) {
    if (o.held) continue;
    o.vx += s * j * k * nx;
    o.vy += s * j * k * ny * 0.6;
    o.vz += s * j * k * nz;
    if (Math.abs(vn) > 0.06) {
      o.calm = 0;
      if (!o.leafed) o.bed = null;
    }
  }
}
function step(o: Orchard, dt: number): boolean {
  let moving = false;
  for (const a of o.oranges) {
    if (a.held) continue;
    if (a.bed && a.calm > CALM) {
      a.vx = a.vz = 0;
      continue;
    }
    const air = a.y > a.r + 0.002 || a.vy > 0.01;
    const [px, pz] = [a.x, a.z];
    if (air) {
      a.vy -= G * dt;
      a.y += a.vy * dt;
      if (a.y <= a.r) {
        a.y = a.r;
        // Dull: a heavy, soft thing. It gives most of the fall to the floor.
        a.vy = a.vy < -0.7 ? -a.vy * 0.34 : 0;
        a.vx *= 0.82;
      }
    } else {
      a.y = a.r;
      a.vy = 0;
      if (a.bed) {
        const w = 2 * Math.PI * 1.25;
        a.vx += (w * w * (a.bed.x - a.x) - 0.62 * w * a.vx) * dt;
        a.vz += (w * w * (a.bed.z - a.z) - 1.1 * w * a.vz) * dt;
      } else {
        const v = Math.hypot(a.vx, a.vz);
        const k = Math.max(0, v - ROLL * dt) / (v || 1);
        a.vx *= k;
        a.vz *= k;
        // Lanes: nothing rolls off the lit strip of floor.
        a.vz -= clamp(a.z - clamp(a.z, -0.3, 0.3), -1, 1) * 9 * dt;
        if (v < 0.11) a.bed = { x: a.x - Math.sign(a.vx || 1) * 0.012, z: a.z };
      }
    }
    a.x += a.vx * dt;
    a.z += a.vz * dt;
    const wall = o.stop - 0.02;
    if (a.bed) a.bed.x = Math.max(a.bed.x, wall);
    if (a.x < wall && a.vx < 0) {
      a.x = wall;
      if (a.vx < -0.05) a.bed = null;
      a.vx *= -0.3;
    }
    // Outside the bag nothing rolls back in: the lip of the paper stops it.
    const lip = MOUTH - 0.3;
    if (!a.leafed && a.vx > 0 && a.x > lip && a.y < a.r + 0.05) {
      a.x = lip;
      a.vx *= -0.22;
    }
    const [dx, dz] = [a.x - px, a.z - pz];
    const roll = Math.hypot(dx, dz) / a.r;
    if (roll > 1e-7) a.m = rotate(a.m, dz, 0, -dx, roll * (air ? 0.7 : 1));
    a.calm = a.bed && Math.hypot(a.vx, a.vz) < 0.014 ? a.calm + dt : 0;
    moving = true;
  }
  for (let i = 0; i < o.oranges.length; i++) for (let j = i + 1; j < o.oranges.length; j++) if (!(o.oranges[i].held && o.oranges[j].held)) collide(o.oranges[i], o.oranges[j]);
  return moving;
}
/** One step. Returns true while anything moves or the light is not back yet. */
export function stepOrchard(o: Orchard, dt: number): boolean {
  const h = 1 / 120;
  let moving = false;
  for (let left = Math.min(dt, 0.05); left > 1e-6; left -= h) moving = step(o, Math.min(h, left)) || moving;
  o.sag *= Math.exp(-dt * 1.6);
  if (o.sag < 0.01) o.sag = 0;
  if (o.dark >= 0) {
    const before = o.dark;
    o.dark += dt;
    // In the dark everything goes back to where it lay.
    const lift = DARK.down + DARK.hold * 0.6;
    if (before < lift && o.dark >= lift) {
      const fresh = createOrchard(false, o.stop);
      o.oranges = fresh.oranges;
      o.fallen = 1;
      o.sag = 0;
    }
    if (o.dark >= DARK_S) o.dark = -1;
    return true;
  }
  return moving || o.sag > 0;
}
