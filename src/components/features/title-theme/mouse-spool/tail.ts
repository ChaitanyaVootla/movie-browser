/** The tail: a chain with weight that is dragged by the rump, lies on whatever is under it and hangs where nothing is. Pure. */
import { TAIL_BONES, TAIL_LINK } from "./bones";
import type { Floor } from "./ground";
import { add, len, mix3, mul, norm, sub, type V3 } from "./vec";

export interface Tail {
  at: V3[];
  was: V3[];
  /** px per second of its quickest joint. */
  speed: number;
  rest: number;
}
export const createTail = (): Tail => ({ at: Array.from({ length: TAIL_BONES + 1 }, (): V3 => [0, 0, 0]), was: Array.from({ length: TAIL_BONES + 1 }, (): V3 => [0, 0, 0]), speed: 0, rest: 0 });
const STEP = 1 / 120;

/** Laid out behind the mouse, still. */
export function layTail(t: Tail, root: V3, back: V3, u: number): void {
  for (let i = 0; i <= TAIL_BONES; i++) {
    t.at[i] = add(root, mul(back, i * TAIL_LINK * u));
    t.was[i] = [...t.at[i]];
  }
}

/** `body`: balls it cannot pass through. */
export function stepTail(t: Tail, root: V3, yaw: number, lift: number, body: readonly (readonly [V3, number])[], floor: Floor, u: number, dt: number): void {
  const link = TAIL_LINK * u;
  const start = t.at[0];
  if (len(sub(root, start)) > 60 * u) layTail(t, root, [-Math.cos(yaw), 0, Math.sin(yaw)], u);
  const n = Math.max(1, Math.round((dt + t.rest) / STEP));
  t.rest = dt + t.rest - n * STEP;
  const wish = norm([-Math.cos(yaw), -0.2 + lift * 0.75, Math.sin(yaw)]);
  let most = 0;
  const first: V3 = [...t.at[0]];
  for (let s = 1; s <= n; s++) {
    t.at[0] = mix3(first, root, s / n);
    for (let i = 1; i <= TAIL_BONES; i++) {
      const p = t.at[i];
      const v = sub(p, t.was[i]);
      const thick = (0.7 + 1.5 * (1 - i / TAIL_BONES)) * u;
      const under = floor.under(p[0], p[1], p[2]) + thick;
      const lies = p[1] < under + 0.35 * u;
      const hold = lies ? 0.72 : 0.94;
      t.was[i] = p;
      t.at[i] = [p[0] + v[0] * hold, p[1] + v[1] * 0.95 - 1700 * u * STEP * STEP, p[2] + v[2] * hold];
    }
    for (let k = 0; k < 5; k++) {
      for (let i = 1; i <= TAIL_BONES; i++) {
        const [a, b] = [t.at[i - 1], t.at[i]];
        const d = sub(b, a);
        const l = len(d) || 1;
        const off = (l - link) / l;
        const give = i === 1 ? 0 : 0.28;
        t.at[i] = sub(b, mul(d, off * (1 - give)));
        if (give) t.at[i - 1] = add(a, mul(d, off * give));
      }
      // Stiff near the rump, slack at the tip.
      for (let i = 1; i <= TAIL_BONES; i++) {
        const s1 = 1 - (i - 1) / TAIL_BONES;
        const way = i === 1 ? wish : norm(sub(t.at[i - 1], t.at[i - 2]));
        t.at[i] = mix3(t.at[i], add(t.at[i - 1], mul(way, link)), i === 1 ? 0.35 : 0.1 + 0.2 * s1 * s1);
      }
      // It curves; it does not fold.
      for (let i = 1; i < TAIL_BONES; i++) {
        const [a, b] = [t.at[i - 1], t.at[i + 1]];
        const d = sub(b, a);
        const l = len(d) || 1;
        const least = link * 1.94;
        if (l >= least) continue;
        const by = mul(d, ((least - l) / l) * (i === 1 ? 1 : 0.8));
        t.at[i + 1] = add(b, by);
        if (i > 1) t.at[i - 1] = sub(a, mul(by, 0.3));
      }
      for (let i = 2; i <= TAIL_BONES; i++)
        for (const [c, r] of body) {
          const p = t.at[i];
          const d: V3 = [p[0] - c[0], (p[1] - c[1]) * 0.6, p[2] - c[2]];
          const l = len(d);
          if (l > r || l < 1e-3) continue;
          const flat = Math.hypot(d[0], d[2]) || 1;
          const by = (r - l) * 0.5;
          t.at[i] = [p[0] + (d[0] / flat) * by, p[1], p[2] + (d[2] / flat) * by];
        }
      for (let i = 1; i <= TAIL_BONES; i++) {
        const p = t.at[i];
        const under = floor.under(p[0], p[1], p[2]) + (0.7 + 1.5 * (1 - i / TAIL_BONES)) * u;
        if (p[1] < under) t.at[i] = [p[0], under, p[2] + (floor.middle(p[2]) - p[2]) * 0.004];
        else if (k === 0) t.at[i] = [p[0], p[1], floor.beside(p[0], p[1], p[2])];
      }
    }
    for (let i = 1; i <= TAIL_BONES; i++) most = Math.max(most, len(sub(t.at[i], t.was[i])) / STEP);
  }
  t.at[0] = [...root];
  t.speed = most;
}
