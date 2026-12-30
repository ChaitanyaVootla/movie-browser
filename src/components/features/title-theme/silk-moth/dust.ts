/** Scales it loses: a ring of points; the shader moves them, here they are only thrown. Pure. */
import type { Rng } from "../kit";
import { DUST_ROW, MAX_DUST } from "./stage";
import type { V3 } from "./vec";

export interface Dust {
  rows: Float32Array;
  next: number;
  /** Rows not sent yet: from, count. */
  fresh: [number, number];
  /** Clock time when the last one is gone. */
  until: number;
}
export const newDust = (): Dust => ({ rows: new Float32Array(MAX_DUST * DUST_ROW).fill(-99), next: 0, fresh: [0, 0], until: 0 });

export function throwDust(d: Dust, rng: Rng, now: number, at: V3, spread: V3, v: V3, wild: number, size: number, count: number): void {
  for (let i = 0; i < count; i++) {
    if (d.fresh[1] === 0) d.fresh[0] = d.next;
    const r = () => rng() + rng() - 1;
    const life = 2.2 + 2.4 * rng();
    const k = d.next * DUST_ROW;
    d.rows.set([
      at[0] + spread[0] * r(), at[1] + spread[1] * r(), at[2] + spread[2] * r(), now + rng() * 0.05,
      v[0] + wild * r(), v[1] + wild * r(), v[2] + wild * r(), life, size * (0.5 + 0.9 * rng() * rng()), rng(),
    ], k);
    d.until = Math.max(d.until, now + life + 0.05);
    d.fresh[1] = Math.min(MAX_DUST, d.fresh[1] + 1);
    d.next = (d.next + 1) % MAX_DUST;
  }
}

/** Hands over the rows that changed, in one or two runs. */
export function sendDust(d: Dust, send: (rows: Float32Array, from: number, count: number) => void): void {
  const [from, count] = d.fresh;
  if (!count) return;
  const first = Math.min(count, MAX_DUST - from);
  send(d.rows, from, first);
  if (count > first) send(d.rows, 0, count - first);
  d.fresh = [0, 0];
}
