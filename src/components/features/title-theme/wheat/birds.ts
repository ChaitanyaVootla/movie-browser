/**
 * A flock that sat in the wheat. Small field birds fly in bounds: a burst of beats lifts them, then the
 * wings close and they drop a little. They leave one after another, bunch up, turn together and are lost
 * over the hills. Pure. Picture pixels, seconds.
 */
import { between, clamp, type Rng } from "../kit";
import { DOT, MAX_BIRDS } from "./stages";

export interface Bird {
  wait: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 1 close by, falling as it flies off into the picture. */
  near: number;
  size: number;
  /** Where in its beat; and until when it beats or glides. */
  beat: number;
  rate: number;
  fold: number;
  bound: number;
  beating: boolean;
  bank: number;
  own: number;
  age: number;
  gone: boolean;
}

export interface Flock {
  birds: Bird[];
  /** The way out, picture pixels: up and round, then away over the hills. */
  path: readonly (readonly [number, number])[];
}

export function flush(x: number, y: number, ear: number, n: number, path: Flock["path"], rng: Rng): Flock {
  const birds = Array.from({ length: Math.min(MAX_BIRDS, n) }, (_, i): Bird => {
    const spread = ear * 3.4;
    return {
      wait: i < 3 ? 0.02 + i * 0.07 : between(rng, 0.12, 1.05) * Math.sqrt(rng()) + 0.1,
      x: x + between(rng, -1, 1) * spread,
      y: y + between(rng, -0.25, 0.35) * spread * 0.5,
      vx: 0, vy: 0, near: 1,
      size: clamp(ear * between(rng, 0.42, 0.54), 15, 32),
      beat: rng() * 6.3, rate: between(rng, 62, 74), fold: 0.9, bound: between(rng, 0.55, 0.9), beating: true, bank: 0, own: rng(), age: 0, gone: false,
    };
  });
  return { birds, path };
}

/** One step; `left` is told where a bird leaves the ears. Returns false once all are gone. */
export function stepFlock(f: Flock, dt: number, rng: Rng, left: (b: Bird) => void): boolean {
  let [cx, cy, vx, vy, n] = [0, 0, 0, 0, 0];
  for (const b of f.birds) {
    if (b.gone || b.wait > 0) continue;
    cx += b.x;
    cy += b.y;
    vx += b.vx;
    vy += b.vy;
    n++;
  }
  if (n) [cx, cy, vx, vy] = [cx / n, cy / n, vx / n, vy / n];
  for (const b of f.birds) {
    if (b.gone) continue;
    if (b.wait > 0) {
      b.wait -= dt;
      if (b.wait <= 0) {
        b.vx = between(rng, -90, 90);
        b.vy = -between(rng, 190, 300);
        left(b);
      }
      continue;
    }
    b.age += dt;
    b.near = 1 / (1 + 0.34 * b.age + 0.1 * b.age * b.age);
    // It heads for the point of the way that fits its age, a little ahead or behind the others.
    const along = clamp(b.age * 0.36 - 0.12 + b.own * 0.14, 0, 0.999) * (f.path.length - 1);
    const k = Math.floor(along);
    const [ax, ay] = f.path[k];
    const [bx, by] = f.path[Math.min(k + 1, f.path.length - 1)];
    const u = along - k;
    const gx = ax + (bx - ax) * u + Math.sin(b.own * 40) * 120 * b.near;
    const gy = ay + (by - ay) * u + Math.cos(b.own * 57) * 62 * b.near;
    const far = Math.hypot(gx - b.x, gy - b.y) || 1;
    const speed = (330 + 120 * b.own) * (0.3 + 0.7 * b.near);
    const turn = b.age < 0.35 ? 1.2 : 3.1;
    let tx = ((gx - b.x) / far) * speed + (n ? (cx - b.x) * 0.35 + vx * 0.12 : 0);
    let ty = ((gy - b.y) / far) * speed + (n ? (cy - b.y) * 0.35 + vy * 0.12 : 0);
    for (const o of f.birds) {
      if (o === b || o.gone || o.wait > 0) continue;
      const dx = b.x - o.x;
      const dy = b.y - o.y;
      const near = dx * dx + dy * dy;
      const room = (b.size * 2.1 * b.near) ** 2;
      if (near < room && near > 0.01) {
        const push = (1 - near / room) * 190 * b.near;
        const l = Math.sqrt(near);
        tx += (dx / l) * push;
        ty += (dy / l) * push;
      }
    }
    // Beats and bounds: it climbs on its beats and sinks with closed wings.
    b.bound -= dt;
    if (b.bound <= 0) {
      b.beating = !b.beating || b.age < 0.6;
      b.bound = b.beating ? between(rng, 0.22, 0.5) : between(rng, 0.1, 0.24);
    }
    ty += b.beating ? -46 * b.near : 92 * b.near;
    const oldVx = b.vx;
    const e = 1 - Math.exp(-dt * turn);
    b.vx += (tx - b.vx) * e;
    b.vy += (ty - b.vy) * e;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.fold += ((b.beating ? 0 : 0.92) - b.fold) * (1 - Math.exp(-dt * (b.beating ? 26 : 17)));
    if (b.beating) b.beat += b.rate * (b.age < 0.5 ? 1.15 : 1) * dt;
    b.bank += (clamp((b.vx - oldVx) / Math.max(dt, 1e-3) / 900, -0.75, 0.75) - b.bank) * (1 - Math.exp(-dt * 7));
    if (b.age > 3 + b.own * 0.7 || b.near * b.size < 2) b.gone = true;
  }
  return f.birds.some((b) => !b.gone);
}

/** Flap angle of a beat: down fast, up slower, a little above the back at the top. */
export const flapAt = (beat: number): number => 0.34 + 0.86 * Math.sin(beat + 0.45 * Math.sin(beat));

export function writeFlock(f: Flock | null, scale: number, out: Float32Array): number {
  let n = 0;
  for (const b of f?.birds ?? []) {
    if (b.gone || b.wait > 0) continue;
    const speed = Math.hypot(b.vx, b.vy) || 1;
    const fade = Math.min(1, b.age * 14) * clamp((3.7 + b.own * 0.7 - b.age - 0.7) / 0.7, 0, 1);
    out.set([b.x, b.y, b.size * (0.22 + 0.78 * b.near) * scale, 0.94 * fade, flapAt(b.beat), b.fold, clamp((b.vx / speed) * 1.05, -1, 1), b.bank], n * DOT);
    n++;
  }
  return n;
}
