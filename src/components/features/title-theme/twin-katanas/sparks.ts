/** Sparks: thrown once into a ring of slots, then flown by the vertex shader. */
import type { Rng } from "../kit";
import type { V3 } from "./space";

export const MAX_SPARKS = 420;
export const SPARK_FLOATS = 12;

export interface Sparks {
  data: Float32Array;
  /** Slots written since the last upload: [first, count] (count 0 = none). */
  dirty: boolean;
  /** Clock time when the last of them is out. */
  until: number;
  next: number;
}
export const newSparks = (): Sparks => ({ data: new Float32Array(MAX_SPARKS * SPARK_FLOATS), dirty: false, until: 0, next: 0 });

export interface Burst {
  at: V3;
  /** Main way (unit), how fast (px/s) and how wide it opens (0 = a jet, 1 = all round). */
  way: V3;
  speed: number;
  open: number;
  count: number;
  life: number;
  width: number;
  /** 0 = steel sparks, 1 = red chips of a letter. */
  red?: number;
}

export function burst(rng: Rng, s: Sparks, now: number, b: Burst): void {
  for (let i = 0; i < b.count; i++) {
    const k = s.next;
    s.next = (s.next + 1) % MAX_SPARKS;
    const a = rng() * Math.PI * 2;
    const c = rng() * 2 - 1;
    const r = Math.sqrt(1 - c * c);
    // A few fly far, most stay near the cut.
    const v = b.speed * (0.16 + 0.84 * rng() ** 1.6);
    const life = b.life * (0.35 + 0.65 * rng());
    s.data.set(
      [
        b.at[0], b.at[1], b.at[2], now,
        (b.way[0] + Math.cos(a) * r * b.open) * v, (b.way[1] + Math.sin(a) * r * b.open) * v, (b.way[2] + c * b.open * 0.6) * v, life,
        b.width * (0.5 + rng() * 0.9), b.red ?? 0, 2.2 + rng() * 2.4, 0,
      ],
      k * SPARK_FLOATS,
    );
    s.until = Math.max(s.until, now + life);
  }
  s.dirty = true;
}
