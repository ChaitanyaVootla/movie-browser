/** When things happen (pure). All times in seconds on the surface's own clock. */
import { between, type Rng } from "../rng";

export type Go = 1 | 2 | 3;
/** Clicks go round in threes: small, different, the big surprise. */
export const goOf = (clicks: number): Go => (((clicks - 1) % 3) + 1) as Go;

/** What it does by itself: soon after opening, later rarely, never right after somebody played. */
export class Alone {
  private due: number;
  turn = 0;

  /** `every`: seconds to the first time, then the least and the most between two. */
  constructor(private readonly rng: Rng, private readonly every: readonly [first: number, least: number, most: number]) {
    this.due = every[0];
  }
  /** True when it is time; the next time is set then. */
  ready(now: number): boolean {
    if (now < this.due) return false;
    this.turn++;
    this.wait(now);
    return true;
  }
  /** The surface has only now been shown. */
  restart(now: number): void {
    if (this.turn === 0 && this.due < Infinity) this.due = now + this.every[0];
  }
  touched(now: number): void {
    this.wait(now);
  }
  in(now: number): number {
    return this.due - now;
  }
  calm(): void {
    this.due = Infinity;
  }
  private wait(now: number): void {
    if (this.due < Infinity) this.due = now + between(this.rng, this.every[1], this.every[2]);
  }
}

interface Part {
  from: number;
  long: number;
  run: (k: number) => void;
}

/** Things that happen later, or for a while. */
export class Timeline {
  private parts: Part[] = [];
  private now = 0;

  after(seconds: number, run: () => void): void {
    this.over(0, run, seconds);
  }
  /** Calls `run` every frame with 0..1; the last call is always 1. */
  over(seconds: number, run: (k: number) => void, delay = 0): void {
    this.parts.push({ from: this.now + delay, long: seconds, run });
  }
  step(now: number): void {
    this.now = now;
    const due = this.parts.filter((p) => p.from <= now);
    // Removed first: what they run may add new ones.
    this.parts = this.parts.filter((p) => p.from > now || now < p.from + p.long);
    for (const p of due.sort((a, b) => a.from - b.from)) p.run(p.long > 0 ? Math.min(1, (now - p.from) / p.long) : 1);
  }
  /** Seconds until something has to be drawn: 0 while something runs, Infinity when nothing waits. */
  next(): number {
    return this.parts.reduce((m, p) => Math.min(m, Math.max(0, p.from - this.now)), Infinity);
  }
  clear(): void {
    this.parts = [];
  }
}
