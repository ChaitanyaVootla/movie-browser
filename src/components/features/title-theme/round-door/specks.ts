/** Petals, dandelion seeds and rings of smoke. Pure: positions in layer px. */
import { clamp, smoothstep } from "../kit";

export const SPECK_ROW = [4, 4] as const;
export const MAX_SPECKS = 110;
export const PETAL = 0;
export const SEED = 3;
interface Speck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  turn: number;
  spin: number;
  /** 0 white, 1 yellow, 2 pink petal, 3 a seed on its parasol. */
  kind: number;
  t: number;
  life: number;
  seed: number;
}
export interface Air {
  specks: Speck[];
}
export const newAir = (): Air => ({ specks: [] });

/** `speed` px a second along the hill, `lift` up. */
export function shed(a: Air, o: { x: number; y: number; n: number; kind?: number; speed: number; lift: number; unit: number; spread?: number }): void {
  for (let i = 0; i < o.n && a.specks.length < MAX_SPECKS; i++) {
    const kind = o.kind ?? (Math.random() < 0.5 ? 0 : Math.random() < 0.55 ? 1 : 2);
    const wild = 0.5 + Math.random();
    const spread = o.spread ?? 0.25 * o.unit;
    a.specks.push({
      x: o.x + (Math.random() - 0.5) * 2 * spread,
      y: o.y + (Math.random() - 0.5) * spread,
      vx: o.speed * wild + (Math.random() - 0.5) * 0.7 * o.unit,
      vy: -o.lift * (0.4 + Math.random()),
      size: o.unit * (kind === SEED ? 0.062 : 0.027) * (0.75 + 0.5 * Math.random()),
      turn: kind === SEED ? 0 : Math.random() * 6.28,
      spin: (Math.random() - 0.5) * 7,
      kind,
      t: 0,
      life: kind === SEED ? 4.5 + 2.5 * Math.random() : 2.4 + 1.4 * Math.random(),
      seed: Math.random() * 6.28,
    });
  }
}
export function stepAir(a: Air, dt: number, unit: number, wind: number): void {
  if (!a.specks.length) return;
  for (const p of a.specks) {
    p.t += dt;
    const seed = p.kind === SEED;
    // A seed hangs in the air and goes where it goes; a petal flutters down.
    const [drag, sink] = seed ? [1.5, -0.10] : [2.1, 0.55];
    const flutter = Math.sin(p.t * (seed ? 1.7 : 5.2) + p.seed);
    p.vx += (wind + flutter * unit * (seed ? 0.18 : 0.5) - p.vx) * Math.min(1, drag * dt);
    p.vy += (sink * unit * (seed ? 1 + 1.3 * Math.sin(p.t * 1.1 + 2 * p.seed) : 1 - 0.6 * Math.abs(flutter)) - p.vy) * Math.min(1, drag * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.turn = seed ? clamp(-p.vx / (3 * unit), -0.5, 0.5) + 0.2 * flutter : p.turn + p.spin * dt;
  }
  a.specks = a.specks.filter((p) => p.t < p.life);
}
export function writeAir(a: Air, out: Float32Array, light: (x: number, y: number) => number): number {
  a.specks.forEach((p, i) => {
    const k = p.t / p.life;
    out.set([p.x, p.y, p.size, p.turn, p.kind, smoothstep(0, 0.06, k) * (1 - smoothstep(0.75, 1, k)), p.t * p.spin * 1.7 + p.seed, light(p.x, p.y)], i * 8);
  });
  return a.specks.length;
}

export interface Ring {
  t: number;
  size: number;
  seed: number;
}
export const RING_LIFE = 5.6;
export const MAX_RINGS = 6;
/** Where each ring is: from the pot up over the hill, slower and wider. `unit` = the door's radius. */
export function writeRings(rings: readonly Ring[], x: number, y: number, unit: number, out: Float32Array): number {
  rings.slice(0, MAX_RINGS).forEach((r, i) => {
    const k = clamp(r.t / RING_LIFE, 0, 1);
    const size = unit * r.size * (0.075 + 0.17 * Math.sqrt(k));
    out.set(
      [
        x + unit * (0.04 * Math.sin(r.t * 1.1 + r.seed) + 0.75 * k ** 1.5),
        y - unit * 0.05 - unit * 0.42 * (1 - (1 - k) ** 1.7),
        size,
        0.36 + 0.12 * Math.sin(r.t * 0.9 + r.seed * 3) + 0.2 * k,
        0.2 + 0.16 * k,
        0.8 * smoothstep(0, 0.05, k) * (1 - smoothstep(0.35, 1, k)),
        r.t,
        0.22 * Math.sin(r.t * 0.7 + r.seed),
      ],
      i * 8,
    );
  });
  return Math.min(MAX_RINGS, rings.length);
}
