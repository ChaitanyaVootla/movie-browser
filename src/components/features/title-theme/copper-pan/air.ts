/** Flames, steam and drops of oil over time. Fills the lists the renderer draws. */
import { clamp, type Rng } from "../kit";
import { CROWN } from "./mesh";
import { EACH, MOST_DROPS, MOST_PUFFS, MOST_TONGUES } from "./renderer";
import { STAND } from "./shape";
import type { Pose } from "./solid";

const JETS = 34;
const BLAZES = 22;

interface Puff {
  x: number;
  y: number;
  z: number;
  size: number;
  age: number;
  life: number;
  seed: number;
  strong: number;
}
interface Drop {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  age: number;
}

export interface Air {
  tongues: Float32Array;
  tongueCount: number;
  puffs: Float32Array;
  puffCount: number;
  drops: Float32Array;
  dropCount: number;
  /** Anything in the air that is still moving. */
  readonly busy: boolean;
  steam: (x: number, z: number, strong: number) => void;
  spit: (x: number, y: number, z: number, many: number, hard: number) => void;
  /** `lean`: how the draught and the hand push the steam, across; `blaze`: how high the brandy burns, 0 to 1. */
  step: (dt: number, lean: number, blaze: number, pan: Pose, time: number) => void;
}

export function createAir(rng: Rng): Air {
  const puffs: Puff[] = [];
  const drops: Drop[] = [];
  const jets = Array.from({ length: JETS }, () => [rng(), rng()] as const);
  const fire = Array.from({ length: BLAZES }, (_, i) => {
    const a = i * 2.4;
    const r = 0.66 * Math.sqrt((i + 0.5) / BLAZES);
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, r, high: (1.75 - 1.05 * r) * (0.75 + 0.5 * rng()), wide: 0.17 + 0.12 * rng(), phase: rng() };
  });
  const air: Air = {
    tongues: new Float32Array(MOST_TONGUES * EACH),
    tongueCount: 0,
    puffs: new Float32Array(MOST_PUFFS * EACH),
    puffCount: 0,
    drops: new Float32Array(MOST_DROPS * EACH),
    dropCount: 0,
    get busy() {
      return puffs.length + drops.length > 0;
    },
    steam(x, z, strong) {
      if (puffs.length >= MOST_PUFFS) return;
      puffs.push({ x, y: STAND + 0.35 + 0.15 * rng(), z, size: 0.2 + 0.12 * rng(), age: 0, life: 3 + 1.4 * rng(), seed: rng(), strong });
    },
    spit(x, y, z, many, hard) {
      for (let i = 0; i < many && drops.length < MOST_DROPS; i++) {
        const a = rng() * Math.PI * 2;
        const out = (0.5 + 1.3 * rng()) * hard;
        drops.push({ x, y, z, vx: Math.cos(a) * out, vy: (2.2 + 3.4 * rng()) * hard, vz: Math.sin(a) * out, r: 0.007 + 0.013 * rng() ** 2, age: 0 });
      }
    },
    step(dt, lean, blaze, pan, time) {
      let n = 0;
      const put = (list: Float32Array, i: number, values: readonly number[]) => list.set(values, i * EACH);
      jets.forEach(([p, q], i) => {
        const a = ((i + 0.3 * p) / JETS) * Math.PI * 2;
        const flick = 1 + 0.1 * Math.sin(time * (7 + 5 * q) + p * 40) + 0.05 * Math.sin(time * 17 + q * 30);
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const [r0, r1] = [CROWN.radius + 0.02, CROWN.radius + 0.02 + (0.17 + 0.07 * q) * flick];
        put(air.tongues, n++, [c * r0, CROWN.y, s * r0, 0.05, c * r1, CROWN.y + (0.19 + 0.06 * p) * flick, s * r1, p, 1, 0.55 + 0.35 * Math.max(0, s), 0.2, 0]);
      });
      if (blaze > 0.01) {
        for (const f of fire) {
          const high = f.high * blaze * (1 + 0.13 * Math.sin(time * (5 + 4 * f.phase) + f.phase * 50));
          const inward = 0.55 + 0.25 * blaze;
          put(air.tongues, n++, [
            pan.x + f.x, pan.y + 0.05, pan.z + f.z, f.wide * (0.7 + 0.5 * blaze),
            pan.x + f.x * inward + lean * 0.3 * high, pan.y + 0.05 + high, pan.z + f.z * inward, f.phase, clamp(1.2 - blaze * 1.25 + f.r * 0.9, 0, 0.92), 0.3 * Math.min(1, blaze * 2.4), 0.75, 0,
          ]);
        }
      }
      air.tongueCount = n;

      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.age += dt;
        const t = p.age / p.life;
        if (t >= 1) {
          puffs.splice(i, 1);
          continue;
        }
        const rise = 0.62 - 0.22 * t;
        p.y += rise * dt;
        p.x += (-0.1 + lean * (0.35 + 0.9 * t) + 0.1 * Math.sin(p.age * 1.7 + p.seed * 9)) * dt;
        p.size += 0.13 * dt;
      }
      air.puffCount = puffs.length;
      puffs.forEach((p, i) => {
        const t = p.age / p.life;
        const seen = Math.min(1, t * 9) * (1 - t) ** 1.3;
        const tilt = -0.1 + lean * (0.3 + t);
        put(air.puffs, i, [p.x, p.y + p.size * 1.6, p.z, p.size, 0, 1.05 * p.strong * seen, p.age, p.seed, tilt, 1, 2.9, 0]);
      });

      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.age += dt;
        d.vy -= 20 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        const inside = Math.hypot(d.x - pan.x, d.z - pan.z) < 0.9;
        if (d.age > 1.4 || (d.vy < 0 && d.y < (inside ? pan.y + 0.03 : 0.01))) drops.splice(i, 1);
      }
      air.dropCount = drops.length;
      drops.forEach((d, i) => {
        const l = Math.hypot(d.vx, d.vy) || 1;
        put(air.drops, i, [d.x, d.y, d.z, d.r, 1, 1, d.age, 0, d.vx / l, d.vy / l, 1 + Math.min(1.6, l * 0.22), 0]);
      });
    },
  };
  return air;
}
