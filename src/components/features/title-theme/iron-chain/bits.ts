/** What flies off: rust, snow, sparks, torn grass, a tracer. One flat pool, drawn as soft or hard streaks. Pure. */
import type { Rng } from "../kit";
import { BIT_FLOATS, type Batch } from "./renderer";
import type { V, View } from "./view";
import { groundY } from "./view";

export type BitKind = "rust" | "dust" | "snow" | "spark" | "grass" | "tracer";
interface Bit {
  kind: BitKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  age: number;
  life: number;
  shade: number;
}
/** Fall (share of gravity), drag 1/s, trail s, hardness. */
const NATURE: Record<BitKind, readonly [number, number, number, number]> = {
  rust: [0.9, 1.2, 0.012, 0.8],
  dust: [0.05, 3.4, 0, 0],
  snow: [0.1, 2.6, 0.006, 0.35],
  spark: [0.75, 0.9, 0.034, 0.55],
  grass: [0.7, 1.6, 0.02, 1],
  tracer: [0, 0, 0, 0.4],
};
const MAX = 220;

export interface Bits {
  readonly count: number;
  add: (kind: BitKind, at: V, v: V, size: number, life: number) => void;
  /** `n` of them round a point, thrown along `push` and in every direction by `spread`. */
  burst: (kind: BitKind, n: number, at: V, push: V, spread: number, size: number, life: number) => void;
  step: (dt: number, view: View, gravity: number) => void;
  write: (out: Batch) => void;
  clear: () => void;
}

export function createBits(rng: Rng): Bits {
  let all: Bit[] = [];
  const add: Bits["add"] = (kind, at, v, size, life) => {
    // Full: the crumbs go first, never the sparks.
    if (all.length >= MAX) all.splice(Math.max(0, all.findIndex((b) => b.kind === "rust")), 1);
    all.push({ kind, x: at.x, y: at.y, z: at.z, vx: v.x, vy: v.y, vz: v.z, size, age: 0, life, shade: rng() });
  };
  return {
    get count() {
      return all.length;
    },
    add,
    burst(kind, n, at, push, spread, size, life) {
      for (let i = 0; i < n; i++) {
        const a = rng() * Math.PI * 2;
        const u = rng() * 2 - 1;
        const s = spread * Math.pow(rng(), 0.6);
        const r = Math.sqrt(1 - u * u) * s;
        add(kind, at, { x: push.x * (0.5 + rng()) + Math.cos(a) * r, y: push.y * (0.5 + rng()) + Math.sin(a) * r, z: push.z * (0.5 + rng()) + u * s }, size * (0.55 + rng() * 0.9), life * (0.5 + rng() * 0.8));
      }
    },
    step(dt, view, gravity) {
      const kept: Bit[] = [];
      for (const b of all) {
        b.age += dt;
        if (b.age >= b.life) continue;
        const [fall, drag] = NATURE[b.kind];
        const k = Math.exp(-drag * dt);
        b.vx *= k;
        b.vz *= k;
        b.vy = b.vy * k + gravity * fall * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        if (b.vy > 0 && b.y > groundY(view, b.z) + b.shade * 5) {
          // Sparks skip once more, the rest is gone in the grass.
          if (b.kind !== "spark") continue;
          b.y -= b.vy * dt;
          b.vy *= -0.35;
          b.vx *= 0.6;
        }
        kept.push(b);
      }
      all = kept;
    },
    write(out) {
      const d = out.data;
      let o = 0;
      out.count = 0;
      for (const b of all) {
        const t = b.age / b.life;
        const [, , trail, hard] = NATURE[b.kind];
        let size = b.size;
        let c: [number, number, number, number];
        if (b.kind === "spark") {
          const g = (1 - t) * (1 - t);
          c = [1.0 * g, (0.42 + 0.5 * g) * g, (0.08 + 0.6 * g * g) * g, 0];
          size *= 0.5 + 0.5 * (1 - t);
        } else if (b.kind === "tracer") {
          const g = 1 - t;
          c = [g, 0.8 * g, 0.5 * g, 0];
        } else if (b.kind === "dust") {
          const a = 0.34 * Math.min(1, t * 9) * (1 - t) * (1 - t);
          size *= 1 + 3.2 * Math.sqrt(t);
          c = [0.36 * a, 0.13 * a, 0.07 * a, a];
        } else {
          const a = Math.min(1, (1 - t) * 2.4);
          const s = b.shade;
          c = b.kind === "snow" ? [0.9 * a, 0.8 * a, 0.8 * a, a * 0.95] : b.kind === "grass" ? [0.14 * a, 0.012 * a, 0.016 * a, a] : [(0.3 + 0.25 * s) * a, (0.09 + 0.08 * s) * a, 0.03 * a, a];
        }
        const tx = b.kind === "tracer" ? b.vx : b.vx * trail;
        const ty = b.kind === "tracer" ? b.vy : b.vy * trail;
        d[o] = b.x;
        d[o + 1] = b.y;
        d[o + 2] = b.z;
        d[o + 3] = size;
        for (let i = 0; i < 4; i++) d[o + 4 + i] = c[i];
        d[o + 8] = tx;
        d[o + 9] = ty;
        d[o + 10] = hard;
        o += BIT_FLOATS;
        out.count++;
      }
    },
    clear: () => {
      all = [];
    },
  };
}
export const BIT_ROOM = MAX;
