/** Loose things in the wind: embers off the flame, sand shaken off the guitar, a few grains a hard gust carries through the air, specks of chrome paint. Pure. */
import { between } from "../kit";

export type BitKind = "ember" | "sand" | "grit" | "chrome";
export interface Bit {
  kind: BitKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  r: number;
  seed: number;
  /** Where it comes to lie, if it falls on the ground here. */
  floor: number;
}
const NATURE = {
  ember: { life: [0.5, 1.7], r: [0.55, 1.25], drag: 2.1, fall: -30, share: 0.75 },
  sand: { life: [0.7, 1.5], r: [0.5, 1.05], drag: 2.6, fall: 620, share: 0.6 },
  grit: { life: [0.8, 1.9], r: [0.4, 0.95], drag: 1.6, fall: 90, share: 2.1 },
  chrome: { life: [0.35, 0.9], r: [0.4, 0.9], drag: 4.2, fall: 60, share: 0.5 },
} as const;

export function bit(rng: () => number, kind: BitKind, x: number, y: number, vx: number, vy: number, floor = Infinity): Bit {
  const n = NATURE[kind];
  return { kind, x, y, vx, vy, age: 0, life: between(rng, n.life[0], n.life[1]), r: between(rng, n.r[0], n.r[1]), seed: rng() * 100, floor };
}
/** `wind` in px/s (negative = to the left). Dead ones leave the list. */
export function stepBits(list: Bit[], dt: number, wind: number): void {
  let kept = 0;
  for (const b of list) {
    b.age += dt;
    if (b.age >= b.life) continue;
    const n = NATURE[b.kind];
    const k = 1 - Math.exp(-n.drag * dt);
    const shiver = b.kind === "ember" ? 130 * Math.sin(b.age * 11 + b.seed) : b.kind === "grit" ? 120 * Math.sin(b.age * 5 + b.seed) - 60 : 0;
    b.vx += (wind * n.share - b.vx) * k;
    b.vy += (shiver - b.vy) * k * 0.6 + n.fall * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y > b.floor) {
      b.y = b.floor;
      b.vy = 0;
      b.vx *= Math.exp(-dt * 9);
    }
    list[kept++] = b;
  }
  list.length = kept;
}

/** Floats per dot: x, y, dx, dy | r, g, b, radius; light only, except sand, which covers (negative radius says so). */
export const DOT = 8;
/** Writes them for the GPU as short streaks along their way. `lamp` = the fire's light at a place. Returns how many. */
export function writeBits(list: readonly Bit[], out: Float32Array, lamp: (x: number, y: number) => number): number {
  const most = Math.floor(out.length / DOT);
  let n = 0;
  for (const b of list) {
    if (n >= most) break;
    const left = 1 - b.age / b.life;
    const o = n++ * DOT;
    out[o] = b.x;
    out[o + 1] = b.y;
    const trail = b.kind === "grit" ? 0.0022 : b.kind === "sand" ? 0.005 : 0.014;
    out[o + 2] = b.vx * trail;
    out[o + 3] = b.vy * trail;
    if (b.kind === "ember") {
      const k = left * (0.7 + 0.5 * Math.sin(b.age * 23 + b.seed));
      out.set([1.5 * k, 0.62 * k * (0.5 + 0.7 * left), 0.16 * k * left, b.r], o + 4);
    } else if (b.kind === "chrome") {
      const k = 0.5 * left;
      out.set([k * 0.92, k * 0.98, k, b.r], o + 4);
    } else {
      const [k, l] = [Math.min(1, left * 2.2, b.age * 14), lamp(b.x, b.y)];
      out.set([(0.34 + 0.8 * l) * k, (0.24 + 0.36 * l) * k, (0.12 + 0.09 * l) * k, -b.r], o + 4);
    }
  }
  return n;
}
