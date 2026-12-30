/** The butterflies (pure): each has its own place; frightened they rise, wander in a cloud and come home. */
import type { Rng } from "../kit/rng";

export interface Seat {
  x: number;
  y: number;
  size: number;
  turn: number;
  lean: number;
  light: number;
}
interface Fly {
  seat: Seat;
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  /** Wings: 0 flat, 1.4 closed over the back. */
  wing: number;
  rest: number;
  /** Seconds it stays up; below 0 it goes home; null: it sits. */
  up: number | null;
  /** Seconds until it slowly opens and closes once, and how far that is. */
  wait: number;
  stir: number;
  seed: number;
  light: number;
  /** Its light now: in the air also the dark ones shine. */
  lit: number;
}

export class Colony {
  readonly flies: Fly[];
  private clock = 0;
  private great = 0;

  constructor(seats: readonly Seat[], private readonly cloud: { x: number; y: number; wide: number; high: number }, private readonly rng: Rng) {
    this.flies = seats.map((seat) => {
      // Open, half closed, or shut and seen from the side.
      const pose = rng();
      const rest = pose < 0.45 ? 0.12 + 0.45 * rng() : pose < 0.76 ? 0.75 + 0.35 * rng() : 1.36 + 0.08 * rng();
      const side = pose < 0.76 ? seat.lean : (rng() < 0.5 ? -1 : 1) * (0.75 + 0.45 * rng());
      const light = seat.light * (rng() < 0.36 ? 0.04 + 0.16 * rng() : 0.65 + 0.5 * rng());
      return { seat: { ...seat, lean: side }, x: seat.x, y: seat.y, vx: 0, vy: 0, turn: seat.turn, wing: rest, rest, up: null, wait: 0, stir: 0, seed: rng(), light, lit: light };
    });
  }

  /** A hand: those near it start, the nearest first. */
  startle(x: number, y: number, reach: number, seconds: number): boolean {
    let any = false;
    for (const f of this.flies) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d > reach || (f.up !== null && f.up > 0.3)) continue;
      const [ax, ay] = [(f.x - x) / (d + 8), (f.y - y) / (d + 8)];
      f.vx += ax * 230 + (this.rng() - 0.5) * 120;
      f.vy += ay * 150 - 130 - 110 * this.rng();
      f.up = seconds * (0.7 + 0.6 * this.rng());
      any = true;
    }
    return any;
  }
  /** Every one of them. */
  rise(seconds: number): void {
    this.great = seconds;
    for (const f of this.flies) {
      f.up = seconds * (0.9 + 0.25 * this.rng());
      f.vx += (this.rng() - 0.5) * 260;
      f.vy -= 120 + 220 * this.rng();
    }
  }
  /** A slow opening of wings runs through them. */
  wave(x: number, y: number): void {
    for (const f of this.flies) if (f.up === null) [f.wait, f.stir] = [Math.hypot(f.x - x, f.y - y) / 330 + 0.2 * this.rng(), 1];
  }

  step(dt: number): boolean {
    this.clock += dt;
    this.great = Math.max(0, this.great - dt);
    const { cloud: c, clock: t } = this;
    let moves = false;
    for (const f of this.flies) {
      if (f.up === null) {
        if (f.stir <= 0) continue;
        moves = true;
        if ((f.wait -= dt) > 0) continue;
        f.stir = Math.max(0, f.stir - dt / 1.7);
        f.wing = f.rest + (f.rest > 0.8 ? -0.95 : 0.8) * Math.sin(f.stir * Math.PI) ** 2;
        continue;
      }
      moves = true;
      f.up -= dt;
      f.lit += ((f.up > 0 ? Math.max(0.8, f.light) : f.light) - f.lit) * (1 - Math.exp(-dt * 3));
      const s = f.seed * 6.283;
      let [ax, ay] = [Math.sin(t * 2.6 + s * 7) * 330 + Math.sin(t * 5.7 + s * 3) * 260, Math.cos(t * 2.2 + s * 5) * 240 + Math.sin(t * 7.1 + s * 11) * 260];
      let drag = 1.5;
      if (f.up > 0 && this.great > 0) {
        const a = s * 3 + t * (0.9 + 0.5 * f.seed);
        const r = 0.35 + 0.65 * ((f.seed * 37) % 1);
        ax += (c.x + Math.cos(a) * c.wide * r - f.x) * 7;
        ay += (c.y + Math.sin(a) * c.high * r - f.y) * 7;
        drag = 3.2;
      } else if (f.up <= 0) {
        const near = Math.min(1, Math.hypot(f.seat.x - f.x, f.seat.y - f.y) / 60);
        [ax, ay] = [ax * near * 0.7 + (f.seat.x - f.x) * 13, ay * near * 0.7 + (f.seat.y - f.y) * 13];
        drag = 5.2;
      }
      f.vx += (ax - f.vx * drag) * dt;
      f.vy += (ay - f.vy * drag) * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.wing = 0.62 + 0.72 * Math.sin(t * (21 + 7 * f.seed) + s);
      const to = Math.max(-1.3, Math.min(1.3, f.vx / 150));
      f.turn += (to - f.turn) * (1 - Math.exp(-dt * 6));
      if (f.up < 0 && Math.hypot(f.seat.x - f.x, f.seat.y - f.y) < 1.6 && Math.hypot(f.vx, f.vy) < 26) {
        Object.assign(f, { x: f.seat.x, y: f.seat.y, vx: 0, vy: 0, up: null, wait: 0, stir: 0.5 });
      }
    }
    return moves;
  }

  /** Eight numbers each, as FLY_VERT reads them. */
  write(into: Float32Array): void {
    this.flies.forEach((f, i) => {
      const flying = f.up !== null;
      into.set([f.x, f.y, f.seat.size * (flying ? 1.12 : 1), f.turn, f.wing, f.lit * (flying ? 1.25 : 0.6 + 0.4 * Math.cos(f.wing)), flying ? 0 : f.seat.lean, f.seed], i * 8);
    });
  }
}
