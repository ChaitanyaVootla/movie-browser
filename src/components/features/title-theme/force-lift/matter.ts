/** Stones and water in the air: where they lie, how they are drawn up, how they fall. Pure; px and seconds. */
import { between, clamp, smoothstep, type Rng } from "../kit";
import { depthAt, seamAt, yAt, type Flat } from "./flat";
import { sheetHeight } from "./acts";

/** Numbers per thing drawn: x, y, radius, kind (0 stone, 1 water) · three angles, seed · stretch, its direction, alpha, ground y. */
export const THING = 12;
const FALL = 1750;

export interface Stone {
  hx: number;
  /** The water line it lies in. */
  ground: number;
  r: number;
  seed: number;
  x: number;
  /** Height over its water line, and speeds. */
  up: number;
  vx: number;
  vup: number;
  spin: [number, number, number];
  mode: "rest" | "pull" | "fall";
  /** Heavier stones leave later. */
  wait: number;
  /** On the visitor's side of the letters. */
  near: boolean;
}

/** Where stones lie: small ones at the letters' feet, some larger ones to the right, a few out on the picture's flat. */
export function layStones(f: Flat, ink: { left: number; width: number }, room: number, unit: number, phone: boolean, rng: Rng): Stone[] {
  const out: Stone[] = [];
  const put = (hx: number, ground: number, r: number) =>
    out.push({ hx, ground, r, seed: rng(), x: hx, up: 0, vx: 0, vup: 0, spin: [rng() * 6, rng() * 6, rng() * 6], mode: "rest", wait: r / (90 * unit) + 0.25 * rng(), near: false });
  const small = phone ? 9 : 17;
  for (let i = 0; i < small; i++) {
    const x = ink.left + ink.width * ((i + 0.15 + 0.7 * rng()) / small);
    const r = between(rng, 1.7, 3.6) * Math.sqrt(unit) + (i % 5 === 2 ? 1.6 * unit : 0);
    put(x, f.base + r * 0.5 + rng() * Math.min(7 * unit, Math.max(0, room - 2 * r - 3)), r);
  }
  if (phone) return out;
  const right = ink.left + ink.width;
  for (const [dx, dy, r] of [[14, 2, 6.5], [26, 7, 3.4], [37, 3, 8.5], [53, 6, 2.6]] as const) put(right + dx * unit, f.base + dy * unit, r * unit);
  // Out on the mirror: further away, so smaller.
  for (let i = 0; i < 9; i++) {
    const x = f.to + (f.width - f.to) * ((i + 0.2 + 0.6 * rng()) / 13);
    const z = between(rng, 0.42, 0.86);
    put(x, yAt(f, x, z), (1.8 + 5.4 * z * rng()) * unit);
  }
  return out;
}

export const stoneY = (s: Stone) => s.ground - s.up - s.r * 0.42;

/** Pulled towards `to` (px, height), or falling back to where it lay. `land` is called when it hits its water. */
export function stepStone(s: Stone, dt: number, to: { x: number; up: number } | null, unit: number, land: (s: Stone, speed: number) => void): void {
  if (to) {
    s.mode = "pull";
    const w = 5.2 - 1.6 * s.seed;
    s.vx += ((to.x - s.x) * w * w - 1.25 * w * s.vx) * dt;
    s.vup += ((to.up - s.up) * w * w - 1.1 * w * s.vup) * dt;
    s.x += s.vx * dt;
    s.up = Math.max(0, s.up + s.vup * dt);
    const k = dt * (0.6 + 1.6 * s.seed) * Math.min(1, s.up / 10);
    s.spin = [s.spin[0] + k * 0.9, s.spin[1] + k * 0.6, s.spin[2] + k];
    return;
  }
  if (s.mode === "rest") return;
  const g = FALL * Math.max(0.6, unit);
  if (s.mode === "pull") {
    s.mode = "fall";
    s.vup = Math.min(s.vup, 90 * unit);
    // Thrown so that it comes down exactly where it lay.
    const time = (s.vup + Math.sqrt(s.vup * s.vup + 2 * g * Math.max(0, s.up))) / g;
    s.vx = time > 0.02 ? (s.hx - s.x) / time : 0;
  }
  s.vup -= g * dt;
  s.up += s.vup * dt;
  s.x += s.vx * dt;
  if (s.up > 0) return;
  land(s, -s.vup);
  s.up = 0;
  s.vup = 0;
  s.vx = 0;
  s.x = s.hx;
  s.mode = "rest";
}

export interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  r: number;
  floor: number;
  seed: number;
  alpha: number;
  /** Drawn up to this letter; -1 when nothing holds it. */
  of: number;
  /** Of the lifted sheet: its place on the flat and how late it comes. */
  sheet: { gy: number; late: number; sky: boolean } | null;
}

export const fling = (x: number, y: number, vx: number, vy: number, r: number, floor: number, rng: Rng): Drop => ({ x, y, vx, vy, g: FALL, r, floor, seed: rng(), alpha: 1, of: -1, sheet: null });

/** The whole flat as drops, in rows that keep their perspective; under the title they rise straight up. */
export function sheetOf(f: Flat, ink: { left: number; width: number }, from: number, unit: number, phone: boolean, rng: Rng): Drop[] {
  const out: Drop[] = [];
  const add = (x: number, gy: number, r: number, sky: boolean) => {
    const d = fling(x, gy, 0, 0, r, gy, rng);
    d.sheet = { gy, late: Math.min(0.75, Math.abs(x - from) / 1900) + 0.07 * rng(), sky };
    out.push(d);
  };
  if (!phone) {
    const rows = 17;
    for (let k = 0; k < rows; k++) {
      const z = 0.26 + (0.72 * (k + 0.5)) / rows;
      const gap = (11 + 23 * z) * unit;
      for (let x = f.from + 30 + gap * rng(); x < f.width; x += gap * between(rng, 0.72, 1.28)) {
        if (rng() > smoothstep(0.35, 1, seamAt(f, x) - 0.2 + smoothstep(f.to, f.to + 150 * unit, x) * 0.25)) continue;
        add(x, yAt(f, x, z + 0.03 * (rng() - 0.5)), (0.9 + 4.1 * z * z * (0.55 + 0.75 * rng())) * unit, true);
      }
    }
  }
  const n = phone ? 44 : 60;
  for (let i = 0; i < n; i++) add(ink.left - 8 + (ink.width + 16) * ((i + rng()) / n), f.base + rng() * 4 * unit, between(rng, 1.1, 3.9) * Math.sqrt(unit), false);
  return out;
}

/** One step for all of them; dead ones are dropped. `t` = seconds into the sheet's act. */
export function stepDrops(drops: Drop[], dt: number, f: Flat, t: number, unit: number, hit: (d: Drop) => void): void {
  let kept = 0;
  for (const d of drops) {
    if (d.sheet) {
      const h = sheetHeight(t, d.sheet.late);
      const before = d.y;
      const swell = 1 + 0.1 * Math.sin(d.x * 0.011 + d.sheet.gy * 0.05) + 0.07 * (d.seed - 0.5);
      if (d.sheet.sky) {
        // A sheet of water going up: past the eye's height it is seen from below.
        const s = seamAt(f, d.x);
        const eye = f.horizon - (1 - s) * 40 * unit;
        d.y = eye + (d.sheet.gy - eye) * (1 - h * swell);
      } else d.y = d.sheet.gy - h * swell * (7 + 24 * d.seed) * unit;
      d.vy = dt > 0 ? (d.y - before) / dt : 0;
      d.alpha = clamp(h * 9, 0, 1);
      if (h <= 0 && t > 2) {
        d.y = d.sheet.gy;
        hit(d);
        continue;
      }
    } else {
      d.vy += d.g * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y >= d.floor && d.vy > 0) {
        hit(d);
        continue;
      }
      if (d.alpha <= 0) continue;
    }
    drops[kept++] = d;
  }
  drops.length = kept;
}

/** Writes stones and drops into `out`; returns how many. */
export function writeThings(stones: readonly Stone[], drops: readonly Drop[], out: Float32Array, unit: number): { all: number; behind: number } {
  const most = Math.floor(out.length / THING);
  let n = 0;
  let behind = 0;
  for (const front of [false, true]) {
    for (const s of stones) {
      // What flies passes behind the letters unless it is on the near side; what lies in the water lies before them.
      if ((s.near || s.up < 1) !== front || n >= most) continue;
      out.set([s.x, stoneY(s), s.r, 0, s.spin[0], s.spin[1], s.spin[2], s.seed, 1, 0, 1, s.ground], n++ * THING);
    }
    if (!front) behind = n;
  }
  for (const d of drops) {
    if (n >= most) break;
    const v = Math.hypot(d.vx, d.vy);
    out.set([d.x, d.y, d.r, 1, 0, 0, 0, d.seed, 1 + Math.min(2.6, (v * 0.0032) / Math.max(0.5, Math.sqrt(d.r / unit))), Math.atan2(d.vy, d.vx), d.alpha, d.floor], n++ * THING);
  }
  return { all: n, behind };
}

/** Depth on the sheet for a poke of the water, for things that land. */
export const pokeDepth = (f: Flat, x: number, y: number) => depthAt(f, x, y);
