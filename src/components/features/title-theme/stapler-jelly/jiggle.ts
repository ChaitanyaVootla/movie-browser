/** Jelly on a desk (pure): it sways, swells, twists and slides, and it can hop. Lengths in units of the table, angles in radians. */
import { clamp } from "../kit/geometry";

const TAU = Math.PI * 2;

/** One way of swinging: a spring that is slow to come to rest. */
class Swing {
  x = 0;
  v = 0;
  constructor(private readonly hz: number, private readonly loss: number, private readonly most: number) {}
  step(t: number, goal: number, firm: number): void {
    const w = TAU * this.hz * firm;
    this.v += (w * w * (goal - this.x) - (this.loss + (firm > 1 ? w : 0)) * this.v) * t;
    this.x = clamp(this.x + this.v * t, -this.most, this.most);
  }
  get rests(): boolean {
    return Math.abs(this.x) < 0.0022 && Math.abs(this.v) < 0.03;
  }
  stop(): void {
    this.x = this.v = 0;
  }
}

/** A hop: from where it is to a place, over a height; `then` when it lands. */
export interface Hop {
  to: readonly [x: number, y: number, z: number];
  /** The highest point above the higher end. */
  over: number;
  seconds: number;
  then?: () => void;
}

export class Jiggle {
  /** Where it stands; y > 0 only while it is in the air or off the desk. */
  pos: [number, number, number] = [0, 0, 0];
  readonly swayX = new Swing(2.5, 1.9, 0.95);
  readonly swayZ = new Swing(2.8, 2.1, 0.6);
  /** Bends like an S. */
  readonly waveX = new Swing(5.1, 3.2, 0.22);
  readonly waveZ = new Swing(5.6, 3.4, 0.2);
  readonly belly = new Swing(3.9, 2.6, 0.16);
  readonly twist = new Swing(3.3, 2.2, 0.5);
  /** Taller (above 0) or flatter. */
  readonly tall = new Swing(3.5, 2.6, 0.3);
  /** The whole block leans, about its foot. */
  readonly lean = new Swing(1.7, 5, 0.5);
  private slide: [number, number] = [0, 0];
  private hop: (Hop & { from: [number, number, number]; at: number }) | null = null;
  private home: readonly [number, number] = [0, 0];
  private rest = 0;
  /** The hand has it: how far it pulls the top, and for how long yet, s. */
  private hold: { x: number; z: number; left: number } | null = null;
  leanTo = 0;

  constructor(private readonly reach: number) {}

  get flying(): boolean {
    return this.hop !== null;
  }

  pull(dx: number, dz: number): void {
    const h = this.hold ?? { x: this.swayX.x, z: this.swayZ.x, left: 0 };
    this.hold = { x: clamp(h.x + dx, -0.9, 0.9), z: clamp(h.z + dz, -0.55, 0.55), left: 0.12 };
    // Past what it can stretch it comes along.
    const more = h.x + dx - this.hold.x;
    this.slide[0] += more * 9;
    this.rest = 0;
  }
  /** A blow: the top flies that way, the foot slides after it. */
  hit(vx: number, vz: number, off = 0): void {
    this.swayX.v += vx * 6;
    this.swayZ.v += vz * 5;
    this.waveX.v -= vx * 5;
    this.waveZ.v -= vz * 4;
    this.twist.v += off * 5;
    this.belly.v += Math.hypot(vx, vz) * 1.6;
    this.tall.v -= Math.hypot(vx, vz) * 1.8;
    this.slide[0] += vx * 1.5;
    this.slide[1] += vz * 0.6;
    this.rest = 0;
  }
  land(hard: number): void {
    this.tall.v -= hard * 5.5;
    this.belly.v += hard * 3.4;
    this.waveX.v += hard * 0.8;
    this.rest = 0;
  }
  jump(hop: Hop): void {
    this.hop = { ...hop, from: [...this.pos], at: 0 };
    this.home = [hop.to[0], hop.to[2]];
    this.slide = [0, 0];
    this.rest = 0;
  }

  /** One frame. True while anything moves. */
  step(dt: number): boolean {
    for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 1 / 240) this.tick(Math.min(left, 1 / 240));
    this.rest += dt;
    const all = [this.swayX, this.swayZ, this.waveX, this.waveZ, this.belly, this.twist, this.tall, this.lean];
    const away = Math.hypot(this.pos[0] - this.home[0], this.pos[2] - this.home[1]);
    if (this.hop || this.hold || this.leanTo || away > 0.004 || all.some((s) => !s.rests)) return true;
    for (const s of all) s.stop();
    this.pos[0] = this.home[0];
    this.pos[2] = this.home[1];
    this.slide = [0, 0];
    return false;
  }

  private tick(t: number): void {
    const { hold, hop, slide } = this;
    if (hold && (hold.left -= t) <= 0) this.hold = null;
    const [was, wasV] = [slide[0], slide[1]];
    if (hop) {
      hop.at = Math.min(1, hop.at + t / hop.seconds);
      const k = hop.at;
      const [a, b] = [hop.from, hop.to];
      // A thrown body: the height is a parabola through both ends.
      const top = Math.max(a[1], b[1]) + hop.over;
      const [up, down] = [Math.sqrt(top - a[1]), Math.sqrt(top - b[1])];
      const s = k * (up + down) - up;
      this.pos = [a[0] + (b[0] - a[0]) * k, top - s * s, a[2] + (b[2] - a[2]) * k];
      if (k === 1) {
        this.pos = [...b] as [number, number, number];
        this.hop = null;
        this.land(Math.min(1.1, 0.35 + down * 0.5));
        this.swayX.v += ((b[0] - a[0]) / hop.seconds) * 1.5;
        this.swayZ.v += ((b[2] - a[2]) / hop.seconds) * 0.9;
        hop.then?.();
      }
    } else {
      // It grips the desk; after a while it draws itself back to its place.
      for (const i of [0, 1] as const) {
        const p = i === 0 ? 0 : 2;
        slide[i] *= Math.exp(-t * 4.2);
        const back = this.rest > 0.5 ? (this.home[i] - this.pos[p]) * Math.min(1, (this.rest - 0.5) * 1.5) * 2.6 : 0;
        this.pos[p] += (slide[i] + back) * t;
      }
      this.pos[0] = clamp(this.pos[0], this.home[0] - this.reach, this.home[0] + this.reach);
      this.pos[2] = clamp(this.pos[2], this.home[1] - 0.5, this.home[1] + 0.35);
    }
    // What the foot does the top does later.
    this.swayX.v -= (slide[0] - was) * 0.35;
    this.swayZ.v -= (slide[1] - wasV) * 0.35;
    this.swayX.step(t, hold?.x ?? 0, hold ? 2.2 : 1);
    this.swayZ.step(t, hold?.z ?? 0, hold ? 2.2 : 1);
    this.waveX.step(t, 0, 1);
    this.waveZ.step(t, 0, 1);
    this.belly.step(t, 0, 1);
    this.twist.step(t, 0, 1);
    this.tall.step(t, hop ? 0.1 : 0, 1);
    this.lean.step(t, this.leanTo, 1);
  }
}
