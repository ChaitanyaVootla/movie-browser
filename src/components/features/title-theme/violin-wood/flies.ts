/** The flies he tried it on (pure): they sit, start when a string sounds, fly in rings to the note, each at its own height, and sit down again. */
import { clamp } from "../kit/geometry";
import type { Rng } from "../kit/rng";

export interface Seat {
  x: number;
  y: number;
  turn: number;
}

export interface Fly extends Seat {
  size: number;
  /** In the air. */
  air: boolean;
  wing: number;
  /** Brighter when it is near. */
  near: number;
  seed: number;
}

interface Way extends Fly {
  /** Where on its ring, how far out, how fast. */
  a: number;
  ring: number;
  pace: number;
  /** Seconds it still flies. */
  left: number;
  seat: Seat;
  wobble: number;
}

export class Flies {
  readonly list: Way[];
  private order = 0;
  private clock = 0;

  constructor(private readonly rng: Rng, private readonly size: number, private readonly seats: readonly Seat[], readonly round: { x: number; y: number; wide: number; high: number }) {
    this.list = seats.map((seat, i) => ({ ...seat, size: size * (0.9 + 0.25 * rng()), air: false, wing: 0, near: 1, seed: rng(), a: i * 1.7, ring: 0.8 + 0.16 * i, pace: 1, left: 0, seat, wobble: 1 }));
  }

  /** A note: they fly `seconds`, faster to a higher one. */
  hear(seconds: number, pitch: number): void {
    this.list.forEach((f, i) => {
      if (!f.air) f.a = Math.atan2((f.y - this.round.y) / this.round.high, (f.x - this.round.x) / this.round.wide);
      f.air = true;
      f.left = Math.max(f.left, seconds + i * 0.25);
      f.pace = 1.5 + pitch * 0.9;
      f.wobble = 1;
    });
  }
  /** All in one order, against the clock, as in his glass. */
  perfect(seconds: number): void {
    this.hear(seconds, 1.4);
    this.order = seconds;
  }
  /** A hand comes near: the one it frightens starts. True when one did. */
  shy(x: number, y: number): boolean {
    let any = false;
    for (const f of this.list) {
      if (f.air || Math.hypot(f.x - x, f.y - y) > 34) continue;
      f.a = Math.atan2((f.y - this.round.y) / this.round.high, (f.x - this.round.x) / this.round.wide);
      [f.air, f.left, f.pace, f.wobble, any] = [true, 1 + this.rng(), 2.4, 1.6, true];
    }
    return any;
  }

  step(dt: number): boolean {
    this.clock += dt;
    this.order = Math.max(0, this.order - dt);
    let moves = false;
    this.list.forEach((f, i) => {
      if (!f.air) return;
      moves = true;
      f.left -= dt;
      f.wing += dt * 90;
      const exact = clamp(this.order, 0, 1);
      f.wobble += ((exact > 0 ? 0.04 : 1) - f.wobble) * (1 - Math.exp(-dt * 3));
      const even = (i / this.list.length) * Math.PI * 2 - this.clock * 2.4;
      if (exact > 0) f.a += Math.sin(even - f.a) * dt * 4;
      f.a -= f.pace * dt;
      const w = f.wobble;
      const r = f.ring + 0.12 * w * Math.sin(this.clock * 3.1 + i * 2);
      const home = f.left < 0;
      const tx = home ? f.seat.x : this.round.x + Math.cos(f.a) * this.round.wide * r + 9 * w * Math.sin(this.clock * 9 + i * 5);
      const ty = home ? f.seat.y : this.round.y + Math.sin(f.a) * this.round.high * r + 11 * w * Math.sin(this.clock * 7.3 + i * 3);
      const k = 1 - Math.exp(-dt * (home ? 5 : 7));
      const [dx, dy] = [(tx - f.x) * k, (ty - f.y) * k];
      f.x += dx;
      f.y += dy;
      if (Math.hypot(dx, dy) > 0.2) f.turn = Math.atan2(dy, dx);
      // The front half of the ring is nearer to us.
      f.size = this.size * (1 + 0.22 * Math.sin(f.a) * (home ? 0 : 1));
      f.near = 1 + 0.25 * Math.sin(f.a);
      if (home && Math.hypot(tx - f.x, ty - f.y) < 0.7) Object.assign(f, f.seat, { air: false, near: 1, wing: 0 });
    });
    return moves;
  }
}
