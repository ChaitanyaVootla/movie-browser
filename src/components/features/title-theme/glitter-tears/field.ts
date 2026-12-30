/** Every flake's life: at home on the letters, wiped, blown off, growing back; and the drops that carry more down. Pure. */
import { clamp, smoothstep } from "../kit";
import type { Flake } from "./flakes";
import type { Track } from "./trace";

/** Per flake, sent to the GPU while anything moves: offset x, y, how much of it shows, how far it has turned. */
export const LIVE = 4;
const HOME = 0, FLYING = 1, SMEARED = 2, GONE = 3;
/** Flakes that ride in one drop, and drops at once. */
export const DROP_FLAKES = 64;
export const DROPS = 3;
/** Extra flakes thrown up by a burst. */
export const SPARE = 420;
/** A slow wave, looked up instead of worked out for every flake in the air. */
const WAVE = Float32Array.from({ length: 256 }, (_, i) => Math.sin((i / 256) * 6.2832));

export interface Drop {
  track: number;
  /** Px along the track (past its end once it falls). */
  s: number;
  v: number;
  /** Seconds since it let go; before that < 0. */
  fall: number;
  y: number;
  on: boolean;
}
export interface Field {
  flakes: readonly Flake[];
  tracks: readonly Track[];
  /** First index of the drops' flakes and of the spare ones. */
  dropsAt: number;
  spareAt: number;
  live: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  age: Float32Array;
  life: Float32Array;
  spin: Float32Array;
  mode: Uint8Array;
  homeY: Float32Array;
  when: Float32Array;
  drops: Drop[];
  /** First and last + 1 flake of each track: they lie together. */
  lanes: [number, number][];
  /** Flakes not at home. */
  astray: number;
  /** The stretches of `live` that changed in the last step: [first, last + 1] flake. */
  changed: [number, number][];
  /** Nothing flies lower than this (px from the letters' top): the tagline is there. */
  floor: number;
  size: number;
  /** Seconds since a burst, and where: the gel under it comes back as the flakes do. */
  burst: { x: number; y: number; t: number };
}
export function createField(flakes: readonly Flake[], tracks: readonly Track[], dropsAt: number, spareAt: number, size: number, floor = 1e4): Field {
  const n = flakes.length, live = new Float32Array(n * LIVE);
  for (let i = 0; i < dropsAt; i++) live[i * LIVE + 2] = 1;
  const drops = Array.from({ length: DROPS }, (): Drop => ({ track: 0, s: 0, v: 0, fall: -1, y: 0, on: false }));
  const lanes = tracks.map((_, k): [number, number] => {
    const from = flakes.findIndex((f) => f.track === k);
    let to = Math.max(0, from);
    while (to < dropsAt && flakes[to].track === k) to++;
    return [Math.max(0, from), to];
  });
  return { flakes, tracks, dropsAt, spareAt, lanes, changed: [], floor, live, vx: new Float32Array(n), vy: new Float32Array(n), age: new Float32Array(n), life: new Float32Array(n), spin: new Float32Array(n), mode: new Uint8Array(n), homeY: Float32Array.from(flakes, (q) => q.y), when: Float32Array.from(flakes, (q) => q.when), drops, astray: 0, size, burst: { x: 0, y: 0, t: 99 } };
}
/** Empties the letters: the glitter then comes down over them (the way it first appears). */
export function shed(f: Field): void {
  for (let i = 0; i < f.dropsAt; i++) {
    f.mode[i] = GONE;
    f.age[i] = -0.1;
    f.live[i * LIVE + 2] = 0;
  }
  f.astray = f.dropsAt;
}
/** A new drop at the head of a track. */
export function weep(f: Field, track: number): void {
  const d = f.drops.find((q) => !q.on);
  if (!d || !f.tracks[track] || f.drops.some((q) => q.on && q.track === track)) return;
  Object.assign(d, { track, s: 0, v: 3 * f.size, fall: -1, y: 0, on: true });
}
/** The pointer's stroke from (x0, y0) to (x1, y1) smears what lies under it along with it. */
export function wipe(f: Field, x0: number, y0: number, x1: number, y1: number, radius: number, rng: () => number): boolean {
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy, l = Math.sqrt(l2);
  if (l < 0.5) return false;
  let any = false;
  for (let i = 0; i < f.dropsAt; i++) {
    if (f.mode[i] !== HOME) continue;
    const { x, y } = f.flakes[i], h = clamp(((x - x0) * dx + (y - y0) * dy) / l2, 0, 1);
    const d = Math.hypot(x - x0 - dx * h, y - y0 - dy * h) / radius;
    if (d > 1 || rng() < d * d * 0.75) continue;
    const push = (30 + 130 * rng()) * (1 - d * 0.6) * Math.min(1.5, l / 9);
    f.mode[i] = SMEARED;
    f.age[i] = 0;
    f.life[i] = 1.4 + rng() * 2.2;
    f.vx[i] = (dx / l) * push + (rng() - 0.5) * 22;
    f.vy[i] = (dy / l) * push + (rng() - 0.5) * 22;
    f.spin[i] = (rng() - 0.5) * 26;
    f.astray++;
    any = true;
  }
  return any;
}
/** The slow burst: glitter leaves the letters round (x, y) and hangs in the air. */
export function burst(f: Field, x: number, y: number, reach: number, rng: () => number): void {
  f.burst = { x, y, t: 0 };
  f.astray++;
  const throwOne = (i: number, dx: number, dy: number, d: number) => {
    const force = (0.35 + 0.65 * rng()) * (1 - d * 0.7) * reach * 1.9, l = Math.hypot(dx, dy) || 1, wide = (rng() - 0.5) * 1.1;
    const ax = dx / l, ay = dy / l;
    f.mode[i] = FLYING;
    f.age[i] = -d * 0.28;
    f.life[i] = 1.9 + rng() * 1.5;
    f.vx[i] = (ax * Math.cos(wide) - ay * Math.sin(wide)) * force;
    f.vy[i] = (ay * Math.cos(wide) + ax * Math.sin(wide)) * force * 0.72 - reach * (0.25 + 0.5 * rng());
    f.spin[i] = (rng() - 0.5) * 9;
  };
  for (let i = 0; i < f.dropsAt; i++) {
    const dx = f.flakes[i].x - x, dy = f.flakes[i].y - y, d = Math.hypot(dx, dy) / reach;
    if (d < 1 && rng() > d * d * d * 0.8) throwOne(i, dx, dy, d);
  }
  for (let i = f.spareAt; i < f.flakes.length; i++) {
    const a = rng() * 6.283, r = Math.sqrt(rng()) * 0.16;
    f.live[i * LIVE] = x + Math.cos(a) * r * reach;
    f.live[i * LIVE + 1] = y + Math.sin(a) * r * reach * 0.5;
    f.live[i * LIVE + 2] = 1;
    throwOne(i, Math.cos(a), Math.sin(a), r);
  }
}

function stepDrops(f: Field, dt: number): boolean {
  let any = false;
  f.drops.forEach((d, k) => {
    if (!d.on) return;
    any = true;
    const t = f.tracks[d.track], end = t.points.length - 1, size = f.size;
    if (d.fall < 0) {
      // Gathers, runs, catches on the way, and slows into the hanging end.
      const left = end - d.s, catchy = 0.35 + 0.65 * smoothstep(-0.55, 0.5, Math.sin(d.s * 0.085 + d.track * 1.7));
      const want = (d.s < 5 ? 9 : 46 * catchy) * size * smoothstep(-1, 22, left);
      d.v += (want - d.v) * (1 - Math.exp(-dt * 3.4));
      d.s = Math.min(end, d.s + d.v * dt);
      if (left < 1.2) d.fall = 0;
    } else {
      d.fall += dt;
      // Swells on its thread, then lets go.
      if (d.fall > 0.9) {
        d.v += 210 * dt;
        d.y += d.v * dt;
      } else d.v = 0;
      if (d.y > 26 * size) d.on = false;
    }
    const head = t.points[Math.round(d.s)], first = f.dropsAt + k * DROP_FLAKES;
    const gone = d.fall > 0.9 ? 1 - smoothstep(6 * size, 26 * size, d.y) : 1;
    const grown = smoothstep(0, 9, d.s) * (1 + 0.25 * smoothstep(0, 0.9, d.fall));
    for (let i = 0; i < DROP_FLAKES; i++) {
      const q = (first + i) * LIVE, fl = f.flakes[first + i];
      // Most in the round of the drop, the rest strung out behind it.
      const back = i < DROP_FLAKES * 0.62 ? 0 : ((i / DROP_FLAKES - 0.62) / 0.38) * 26 * size;
      const p = back > 0 ? t.points[Math.max(0, Math.round(d.s - back))] : head;
      const slim = back > 0 ? 0.55 : 1;
      f.live[q] = p.x + fl.x * slim * grown;
      f.live[q + 1] = p.y + (back > 0 ? 0 : fl.y * grown) + (back > 0 && d.y > 0 ? 0 : d.y);
      f.live[q + 2] = d.on ? (back > 0 ? (d.y > 0 ? 0 : 0.9) : gone) : 0;
      f.live[q + 3] += dt * (2 + d.v * 0.12) * (fl.tint - 0.5);
    }
  });
  return any;
}

/** A drop going by rolls the flakes it passes. */
function stirLanes(f: Field, dt: number): void {
  for (const d of f.drops) {
    if (!d.on || d.fall >= 0) continue;
    const [a, b] = f.lanes[d.track];
    for (let i = a; i < b; i++) if (Math.abs(f.flakes[i].at - d.s + 4) < 9 * f.size) f.live[i * LIVE + 3] += dt * 14 * (f.flakes[i].tint - 0.5);
    f.changed.push([a, b]);
  }
}
/** One step; true while anything moves. */
export function stepField(f: Field, dt: number): boolean {
  f.changed = [];
  const dropping = stepDrops(f, dt);
  if (dropping) f.changed.push([f.dropsAt, f.spareAt]);
  stirLanes(f, dt);
  f.burst.t += dt;
  if (f.astray === 0) return dropping;
  f.changed = [[0, f.flakes.length]];
  const { live, vx, vy, age, mode, life, spin, homeY, when, dropsAt, floor, size } = f, dragAir = Math.exp(-dt * 2.7), dragSkin = Math.exp(-dt * 9);
  let astray = 0;
  for (let i = 0; i < mode.length; i++) {
    const m = mode[i];
    if (m === HOME) continue;
    astray++;
    const q = i * LIVE;
    age[i] += dt;
    if (m === GONE) {
      const k = clamp((age[i] - when[i]) / 0.45, 0, 1);
      live[q] = 0;
      live[q + 1] = -7 * size * (1 - k) * (1 - k);
      live[q + 2] = k;
      if (k >= 1) mode[i] = HOME;
      continue;
    }
    if (age[i] < 0) continue;
    const flying = m === FLYING, drag = flying ? dragAir : dragSkin;
    vx[i] *= drag;
    vy[i] *= drag;
    if (flying) {
      // It hangs in warm air: slow curls, each flake its own.
      const curl = WAVE[(age[i] * 82 + i * 69) & 255];
      vx[i] += curl * 14 * dt;
      vy[i] += (26 + curl * 9) * dt;
    } else spin[i] *= dragSkin;
    live[q] += vx[i] * dt;
    live[q + 1] += vy[i] * dt;
    live[q + 3] += spin[i] * dt;
    const left = life[i] - age[i];
    live[q + 2] = clamp(left / (flying ? 0.9 : 0.6), 0, 1);
    if (flying) {
      const y = live[q + 1] + (i < dropsAt ? homeY[i] : 0);
      live[q + 2] *= clamp((floor - y) / 22, 0, 1);
    }
    if (left > 0) continue;
    live[q + 2] = 0;
    age[i] = 0;
    mode[i] = i >= dropsAt ? HOME : GONE;
  }
  f.astray = astray;
  return true;
}
