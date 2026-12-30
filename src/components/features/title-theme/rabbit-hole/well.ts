/** What is in the rabbit hole and how it moves (pure). x right, y down, z away from us; the well has radius 1 and repeats. */
import { between, type Rng } from "../kit";
import { add, cross, quatAbout, quatMul, quatOf, quatTurn, unit, type Kind, type V3, type V4 } from "./shapes";

/** After this depth the well is the same again: six tiles of its earth. */
export const PERIOD = Math.PI * 4;
/** The nearest that is still drawn. */
export const NEAR = 0.3;
/** Nearer than this a thing has flown past us. */
export const GONE = 0.58;

/** One body for the graphics card: place and size, turn, its own number (0..1), kind of life. */
export interface Piece {
  kind: Kind;
  at: V3;
  size: V3;
  q: V4;
  seed: number;
}
export interface Shelf {
  a: number;
  z: number;
  half: number;
}

/** The frame of a place on the wall: x along it, y up to us, z towards the middle. */
function wallTurn(a: number): V4 {
  const z: V3 = [-Math.cos(a), -Math.sin(a), 0];
  const y: V3 = [0, 0, -1];
  return quatOf([y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]], y, z);
}
/** The turn that shows a thing's upper side towards `up`, spun round it by `heading`. */
export function facing(up: V3, heading: number): V4 {
  const y = unit(up);
  const x = unit(cross(y, [0, 0, 1]));
  return quatMul(quatAbout(y, heading), quatOf(x, y, cross(x, y)));
}
const onWall = (a: number, z: number, r: number): V3 => [Math.cos(a) * r, Math.sin(a) * r, z];

/** Shelves wind down like a stair, filled with books and things, lamps between them. */
export function furnish(rng: Rng): { pieces: Piece[]; shelves: Shelf[]; lamps: V3[] } {
  const pieces: Piece[] = [];
  const shelves: Shelf[] = [];
  const lamps: V3[] = [];
  const COUNT = 27;
  for (let i = 0; i < COUNT; i++) {
    const a = i * 1.396 + 0.35 + between(rng, -0.12, 0.12);
    const z = (i / COUNT) * PERIOD + between(rng, -0.05, 0.05);
    if (i % 2 === 1) {
      const lampA = a + 0.62;
      const q = wallTurn(lampA);
      const at = onWall(lampA, z - 0.05, 0.83);
      pieces.push({ kind: "lamp", at, size: [0.36, 0.36, 0.36], q, seed: rng() });
      lamps.push([Math.cos(lampA) * 0.8, Math.sin(lampA) * 0.8, z - 0.14]);
    }
    if (i % 5 === 3) {
      const b = a - 0.75;
      pieces.push({ kind: "frame", at: onWall(b, z + 0.1, 0.95), size: [0.36, 0.36, 0.36], q: quatMul(wallTurn(b), quatAbout([0, 0, 1], between(rng, -0.25, 0.25))), seed: rng() });
    }
    const half = between(rng, 0.36, 0.46);
    shelves.push({ a, z, half });
    const q = wallTurn(a);
    const base = onWall(a, z, 0.87);
    pieces.push({ kind: "shelf", at: base, size: [half * 2, 1, 1], q: quatMul(q, quatAbout([0, 0, 1], between(rng, -0.03, 0.03))), seed: rng() });
    const put = (kind: Kind, x: number, high: number, size: V3, turn: V4) => {
      const o = quatTurn(q, [x, high, -0.01]);
      pieces.push({ kind, at: add(base, o), size, q: quatMul(q, turn), seed: rng() });
    };
    let x = -half + 0.03;
    while (x < half - 0.06) {
      const what = rng();
      if (what < 0.13) {
        const s = between(rng, 0.13, 0.17);
        put(rng() < 0.5 ? "jar" : "bottle", x + s * 0.4, s * 0.5, [s, s, s], quatAbout([0, 1, 0], rng() * 6));
        x += s * 0.85;
      } else if (what < 0.19 && x < half - 0.2) {
        put("cup", x + 0.09, 0.045, [0.19, 0.19, 0.19], quatAbout([0, 1, 0], rng() * 6));
        x += 0.2;
      } else if (what < 0.27) x += between(rng, 0.03, 0.1);
      else {
        const [thick, high] = [between(rng, 0.032, 0.072), between(rng, 0.17, 0.27)];
        const lean = rng() < 0.16 ? between(rng, 0.1, 0.3) : between(rng, -0.02, 0.02);
        put("book", x + thick / 2 + Math.abs(lean) * high * 0.5, high / 2, [thick, high, between(rng, 0.13, 0.18)], quatAbout([0, 0, 1], -lean));
        x += thick + 0.004 + Math.abs(lean) * high * 0.8;
      }
    }
  }
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2;
    const s = between(rng, 0.7, 1.35);
    pieces.push({ kind: i % 2 ? "rootA" : "rootB", at: onWall(a, (i / 26) * PERIOD, 0.97), size: [s, s, s], q: quatMul(wallTurn(a), quatAbout([0, 0, 1], between(rng, -0.7, 0.7))), seed: rng() });
  }
  return { pieces, shelves, lamps };
}

export interface Thing extends Piece {
  at: V3;
  v: V3;
  /** Turns, radians a second. */
  w: V3;
  /** Where it floats at rest; without one it is on its way through and gone at the end. */
  home?: { at: V3; q: V4 };
}

export const DROPS: readonly (readonly [Kind, number])[] = [["cup", 0.26], ["book", 0.3], ["teapot", 0.3], ["key", 0.3], ["clock", 0.26], ["card", 0.24], ["jar", 0.24], ["chair", 0.52], ["openBook", 0.34], ["bottle", 0.26]];

export const sizeOf = (kind: Kind, s: number): V3 => (kind === "book" ? [s * 0.26, s, s * 0.7] : [s, s, s]);

export class Fall {
  things: Thing[] = [];
  /** How deep we are, how fast, and the turn of the well. */
  deep = 0;
  speed = 0;
  roll = 0;
  spin = 0;
  /** -1 while up and down have changed places. */
  down = 1;
  /** The eye beside the middle, and where it wants to be. */
  eye: [number, number] = [0, 0];
  want: [number, number] = [0, 0];
  private eyeV: [number, number] = [0, 0];

  constructor(private readonly rng: Rng) {}

  stay(kind: Kind, at: V3, size: number, q: V4): void {
    this.things.push({ kind, at, size: sizeOf(kind, size), q, seed: this.rng(), v: [0, 0, 0], w: [0, 0, 0], home: { at, q } });
  }
  drop(at: V3, v: V3, pick = this.rng()): void {
    const { rng } = this;
    const [kind, s] = DROPS[Math.floor(pick * DROPS.length) % DROPS.length];
    const w = unit([rng() - 0.5, rng() - 0.5, rng() - 0.5]);
    const k = between(rng, 1.6, 4);
    this.things.push({ kind, at, size: sizeOf(kind, s), q: quatAbout([rng() - 0.5, rng() - 0.5, rng() - 0.5], rng() * 6), seed: rng(), v, w: [w[0] * k, w[1] * k, w[2] * k] });
    if (this.things.length > 60) this.things.splice(this.things.findIndex((t) => !t.home), 1);
  }

  /** True while anything moves. `touched` hears where something knocks on the wall. */
  step(dt: number, touched?: (t: Thing) => void): boolean {
    const { rng } = this;
    let moves = false;
    this.deep += this.speed * dt;
    this.roll += this.spin * dt;
    const brake = (v: number, drag: number, rest: number) => {
      const n = v * Math.exp(-drag * dt);
      return Math.abs(n) <= rest * dt ? 0 : n - Math.sign(n) * rest * dt;
    };
    this.speed = brake(this.speed, 1, 0.09);
    this.spin = brake(this.spin, 1.6, 0.03);
    if (this.speed || this.spin) moves = true;
    for (const i of [0, 1] as const) {
      const pull = (this.want[i] - this.eye[i]) * 26 - this.eyeV[i] * 10;
      this.eyeV[i] += pull * dt;
      this.eye[i] += this.eyeV[i] * dt;
      if (Math.abs(this.eyeV[i]) > 0.002 || Math.abs(this.want[i] - this.eye[i]) > 0.001) moves = true;
    }
    for (const t of this.things) {
      const [x, y, z] = t.at;
      let [vx, vy, vz] = t.v;
      if (t.home && this.down > 0) {
        const h = t.home;
        const k = 2.6;
        vx += ((h.at[0] - x) * k - vx * 1.7) * dt;
        vy += ((h.at[1] - y) * k - vy * 1.7) * dt;
        vz += ((h.at[2] - z) * k * 0.8 - vz * 3.1 - this.speed * 0.7) * dt;
        // Turns back until it shows its good side.
        const off = quatMul(h.q, [-t.q[0], -t.q[1], -t.q[2], t.q[3]]);
        const s = off[3] < 0 ? -1 : 1;
        t.w = [0, 1, 2].map((i) => t.w[i] + (off[i] * s * 3.4 - t.w[i] * 1.35) * dt) as unknown as V3;
        t.w = add(t.w, [this.speed * 0.25 * (t.seed - 0.3), this.speed * 0.2 * (t.seed - 0.7), this.speed * 0.2 * (0.5 - t.seed)], dt * 3);
      } else vz += (this.down * 2.6 - vz * 0.75) * dt - (t.home ? 0 : this.speed * 0.02 * dt);
      const r = Math.hypot(x, y);
      const most = 0.86 - Math.max(...t.size) * 0.3;
      if (r > most && x * vx + y * vy > 0) {
        const n = (x * vx + y * vy) / (r * r);
        if (n * r > 0.12) touched?.(t);
        vx -= x * n * 1.5;
        vy -= y * n * 1.5;
        t.w = [t.w[0] + between(rng, -1, 1), t.w[1] + between(rng, -1, 1), t.w[2]];
      }
      t.v = [vx, vy, vz];
      t.at = [x + vx * dt, y + vy * dt, z + vz * dt];
      const much = Math.hypot(...t.w);
      if (much > 1e-4) t.q = quatMul(quatAbout(t.w, much * dt), t.q);
      const near = t.home && Math.hypot(t.home.at[0] - t.at[0], t.home.at[1] - t.at[1], t.home.at[2] - t.at[2]) < 0.012;
      if (near && this.down > 0 && Math.hypot(...t.v) < 0.008 && much < 0.03) {
        t.v = [0, 0, 0];
        t.w = [0, 0, 0];
      } else moves = true;
    }
    this.things = this.things.filter((t) => t.home || (t.at[2] < 13 && t.at[2] > GONE));
    // What floated here and has flown up comes again from below.
    for (const t of this.things) if (t.home && t.at[2] < GONE) t.at = [t.at[0] * 0.5, t.at[1] * 0.5, between(rng, 8, 11)];
    return moves;
  }
}
