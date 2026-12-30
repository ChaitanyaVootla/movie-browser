/** The pool's right end (pure), the same curve as `edgeAt` in material.ts, and the beads that creep back to it. */
import { clamp } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";

export const TONGUES = 2;
/** Css px/s (times the title's size). */
const CREEPS = 13;
const HOP_S = 0.5;

/** Height on the page, how far it reaches out, half its breadth. */
export type Tongue = readonly [y: number, out: number, half: number];

export function poolEdge(pool: readonly [number, number, number, number], k: number, tongues: readonly Tongue[]): (y: number) => number {
  const [water, right, low, bottom] = pool;
  return (y) => {
    const d = y - water;
    const wave = 12 * Math.sin(y / (47 * k) + 1.6) * k * clamp(d / (40 * k), 0, 1);
    const out = tongues.reduce((sum, [ty, much, half]) => sum + much * Math.exp(-0.8 * ((y - ty) / half) ** 4), 0);
    return right + (low - right) * clamp(d / Math.max(1, bottom - water), 0, 1) ** 1.25 + wave + out;
  };
}

interface Stray {
  y: number;
  r: number;
  /** Farthest it is thrown, and where it is now, from the edge. */
  far: number;
  off: number;
  /** Below 1 it is on its way out through the air. */
  hop: number;
  /** Seconds the pool keeps it. */
  kept: number;
}

/** Beads that lie before the pool: while there is movement they creep home, are swallowed and thrown out again. */
export class Strays {
  readonly list: Stray[];

  constructor(private readonly rng: Rng, private readonly k: number, spots: readonly (readonly [y: number, far: number, r: number])[], private readonly edge: (y: number) => number, private readonly home: (x: number, y: number, r: number) => void) {
    this.list = spots.map(([y, far, r]) => ({ y, r, far, off: far * between(rng, 0.55, 1), hop: 1, kept: 0 }));
  }

  /** `pace` 0..1: how awake the metal is. True while one is in the air. */
  step(dt: number, pace: number): boolean {
    let flies = false;
    for (const s of this.list) {
      if (s.hop < 1) {
        s.hop = Math.min(1, s.hop + dt / HOP_S);
        s.off = -s.r + (s.far + s.r) * s.hop;
        flies = true;
      } else if (s.kept > 0) {
        s.kept -= dt * pace;
        if (s.kept <= 0) s.hop = 0;
      } else {
        // The nearer, the faster the pool draws it in.
        s.off -= CREEPS * this.k * (1 + 1.6 * Math.exp(-Math.max(0, s.off) / (9 * this.k))) * dt * pace;
        if (s.off < -s.r) {
          this.home(this.edge(s.y) - s.r, s.y, s.r);
          s.kept = between(this.rng, 0.5, 2.2);
        }
      }
    }
    return flies;
  }

  /** x, y, radius of each; one that the pool keeps has radius 0. The ground under it is `y + 0.62 r` of its place. */
  values(): (readonly [x: number, y: number, r: number, ground: number])[] {
    return this.list.map((s) => {
      const lift = s.hop < 1 ? Math.sin(Math.PI * s.hop) * 34 * this.k : 0;
      return [this.edge(s.y) + s.off, s.y - lift, s.kept > 0 ? 0 : s.r, s.y + s.r * 0.62];
    });
  }
}
