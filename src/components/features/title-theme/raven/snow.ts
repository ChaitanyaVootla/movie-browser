/** Loose snow the wings stir up, and his breath: a small pool of points. Pure. */
import { between, type Rng } from "../kit/rng";
import { POINT_FLOATS } from "./gl-raven";
import type { Spot } from "./flight";

const MAX = 170;
const FLAKE = 0;
const BREATH = 2;

export interface Snow {
  /** Knocked off the letters at these places (px) by a beat above `from`. */
  burst: (places: readonly { x: number; y: number }[], from: Spot, force: number) => void;
  /** A few flakes thrown about behind a wing. */
  stir: (at: Spot, unit: number, count: number, vx: number) => void;
  breath: (at: Spot, dir: number, unit: number) => void;
  /** Air pushed down and out from here (px, strength 0..1). */
  press: (at: Spot, unit: number, force: number) => void;
  step: (dt: number) => boolean;
  /** Points for the shader. */
  fill: () => { data: Float32Array; count: number };
}

interface Bit {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  age: number;
  life: number;
  kind: number;
  turn: number;
}

export function createSnow(rng: Rng): Snow {
  const bits: Bit[] = [];
  const data = new Float32Array(MAX * POINT_FLOATS);
  const add = (b: Omit<Bit, "age" | "turn">) => {
    if (bits.length >= MAX) bits.shift();
    bits.push({ ...b, age: 0, turn: rng() * 6.28 });
  };
  return {
    burst: (places, from, force) => {
      for (const p of places) {
        const dx = p.x - from.x;
        const reach = Math.max(30, Math.abs(dx));
        add({ x: p.x, y: p.y - 1, z: between(rng, -10, 26), vx: (dx / reach) * between(rng, 60, 210) * force + between(rng, -30, 30), vy: -between(rng, 20, 150) * force, vz: between(rng, -40, 130) * force, size: between(rng, 1.4, 4.2), life: between(rng, 1.1, 2.6), kind: FLAKE });
      }
    },
    stir: (at, unit, count, vx) => {
      for (let i = 0; i < count; i++)
        add({ x: at.x + between(rng, -1, 1) * unit, y: at.y - unit * between(rng, 0, 0.9), z: at.z + between(rng, -0.6, 0.9) * unit, vx: vx * between(rng, 0.1, 0.5) + between(rng, -60, 60), vy: between(rng, 20, 160), vz: between(rng, -60, 60), size: between(rng, 1.4, 3.6), life: between(rng, 0.7, 1.7), kind: FLAKE });
    },
    breath: (at, dir, unit) => {
      for (let i = 0; i < 5; i++)
        add({ ...at, vx: dir * between(rng, 0.25, 0.6) * unit, vy: -between(rng, 0.02, 0.12) * unit, vz: between(rng, 0, 0.2) * unit, size: unit * between(rng, 0.1, 0.24), life: between(rng, 0.7, 1.2), kind: BREATH });
    },
    press: (at, unit, force) => {
      for (const b of bits) {
        if (b.kind === BREATH) continue;
        const [dx, dy] = [b.x - at.x, b.y - (at.y - unit * 0.4)];
        const d2 = (dx * dx + dy * dy) / (unit * unit * 1.9);
        if (d2 > 4) continue;
        const k = force * Math.exp(-d2) * 34;
        b.vx += Math.sign(dx) * k * 0.7;
        b.vy += k * (dy > 0 ? 0.55 : -0.25);
      }
    },
    step: (dt) => {
      const slow = Math.exp(-dt * 2.1);
      for (const b of bits) {
        b.age += dt;
        if (b.kind === BREATH) {
          b.size *= 1 + dt * 1.9;
          b.vx *= Math.exp(-dt * 2.6);
        } else {
          // Swirls, then falls like the rest of the snow.
          const a = b.turn + b.age * 5;
          b.vx = b.vx * slow + Math.cos(a) * 70 * dt;
          b.vy = b.vy * slow + (46 + Math.sin(a) * 60) * dt;
          b.vz *= slow;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
      }
      for (let i = bits.length - 1; i >= 0; i--) if (bits[i].age >= bits[i].life) bits.splice(i, 1);
      return bits.length > 0;
    },
    fill: () => {
      bits.forEach((b, i) => {
        const k = b.age / b.life;
        const alpha = b.kind === BREATH ? 0.12 * Math.min(1, b.age * 9) * (1 - k) ** 1.5 : 0.85 * Math.min(1, b.age * 14) * (1 - k * k);
        data.set([b.x, b.y, b.z, b.size, alpha, b.kind], i * POINT_FLOATS);
      });
      return { data, count: bits.length };
    },
  };
}
