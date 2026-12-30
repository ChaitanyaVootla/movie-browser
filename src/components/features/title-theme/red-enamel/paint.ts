/** Where the red is: splats that sit, runs that come down from them and stop when they are used up (pure). */
import { between, type Rng } from "../kit/rng";

export const MOST_SPLATS = 6;
export const MOST_RUNS = 26;

export interface Splat {
  x: number;
  y: number;
  /** Size of its body, css px; 0 = none. */
  r: number;
  seed: number;
  /** 0 just hitting .. 1 there. */
  open: number;
}

export interface Run {
  x: number;
  from: number;
  /** Where its thick end is now. */
  y: number;
  r: number;
  /** How far it can still go, css px. */
  left: number;
  /** Seconds it hangs before it goes on. */
  hangs: number;
}

/** Speed of a run, css px/s for a thick end 10 px in radius. */
const PACE = 190;

export class Paint {
  readonly splats: Splat[] = Array.from({ length: MOST_SPLATS }, () => ({ x: 0, y: 0, r: 0, seed: 0, open: 0 }));
  readonly runs: Run[] = Array.from({ length: MOST_RUNS }, () => ({ x: 0, from: 0, y: 0, r: 0, left: 0, hangs: 0 }));
  private nextSplat = 0;
  private nextRun = 0;

  /** `edge`: distance to the letters; a run hangs a moment at their lower edges. `floor`: runs end above it. */
  constructor(private readonly rng: Rng, private readonly edge: (x: number, y: number) => number, private readonly floor: (x: number) => number) {}

  get count(): number {
    return this.splats.filter((s) => s.r > 0).length;
  }

  splash(x: number, y: number, r: number, runs: number, far: number): Splat {
    const { rng } = this;
    const splat = this.splats[this.nextSplat++ % MOST_SPLATS];
    Object.assign(splat, { x, y, r, seed: Math.floor(rng() * 200), open: 0 });
    for (let i = 0; i < runs; i++) {
      const at = runs === 1 ? 0 : (i / (runs - 1)) * 2 - 1;
      const across = (at * 0.62 + between(rng, -0.1, 0.1)) * r;
      this.run(x + across, y + r * (0.42 - 0.3 * at * at), between(rng, 0.075, 0.15) * r + 1.5, far * between(rng, 0.3, 1) * (1 - 0.35 * Math.abs(at)), between(rng, 0.1, 0.7));
    }
    return splat;
  }

  run(x: number, y: number, r: number, left: number, hangs: number): void {
    Object.assign(this.runs[this.nextRun++ % MOST_RUNS], { x, from: y, y, r, left, hangs });
  }

  /** True while something runs. */
  step(dt: number): boolean {
    let runs = false;
    for (const d of this.runs) {
      if (d.left <= 0 || d.r <= 0) continue;
      runs = true;
      if (d.hangs > 0) {
        d.hangs -= dt;
        continue;
      }
      // Thick ones are fast; what is nearly used up creeps.
      const way = Math.min(d.left, PACE * (d.r / 10) ** 1.5 * Math.min(1, d.left / 70 + 0.06) * dt);
      const was = this.edge(d.x, d.y + d.r * 0.5);
      d.y += way;
      d.left -= way;
      if (d.left < 0.4 || d.y > this.floor(d.x) - d.r) d.left = 0;
      else if (was < 0 && this.edge(d.x, d.y + d.r * 0.5) >= 0) d.hangs = between(this.rng, 0.25, 0.9);
    }
    return runs;
  }

  clear(): void {
    for (const s of this.splats) s.r = 0;
    for (const d of this.runs) Object.assign(d, { r: 0, left: 0 });
  }
}
