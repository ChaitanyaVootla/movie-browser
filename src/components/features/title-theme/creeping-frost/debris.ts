/** Everything loose: slabs that tumble and shatter, crystals and icicles that fall, chips, powder, drops, curls, dust and cold breath. Pure. */
import { clamp, type Point } from "../kit/geometry";
import { FROND, writeCrystal, writeIcicle, type Crystal, type Icicle } from "./crystals";

/** Corner x, y, z · from x, y · normal x, y, z · 0 face, 1 side. */
export const PLATE = 9;
/** x, y, size, turn · kind, seed, strength, stretch. */
export const BIT = 8;
export const MAX_CORNERS = 7000;
export const MAX_BITS = 1300;
const MAX_LOOSE = 220;
const PULL = 1350;

export const CHIP = 0;
export const POWDER = 1;
export const DROP = 2;
export const CURL = 3;
export const DUST = 4;
export const MIST = 5;

interface Slab {
  shape: Point[];
  from: Point;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Turns round this axis. */
  ax: number;
  ay: number;
  az: number;
  turn: number;
  spin: number;
  thick: number;
  size: number;
}
interface Bit {
  kind: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  turn: number;
  spin: number;
  stretch: number;
  seed: number;
  born: number;
  until: number;
  floor: number;
  rest: boolean;
  /** Its place in the heap at the foot. */
  bin: number;
}
type Loose = { x: number; y: number; vx: number; vy: number; spin: number; turn: number } & ({ crystal: Crystal } | { icicle: Icicle });

type Stir = 0 | 1 | 2 | 3;

export interface Debris {
  readonly plates: Float32Array;
  readonly corners: () => number;
  readonly bits: Float32Array;
  readonly bitCount: () => number;
  readonly fronds: Float32Array;
  readonly frondCount: () => number;
  /** Drops that creep over the letters: x, y, size, stretch. Moved by whoever owns them. */
  beads: readonly { x: number; y: number; size: number; v: number }[];
  slab: (corners: readonly Point[], vx: number, vy: number, vz: number, thick: number) => void;
  /** `n` loose things of a kind round a point, thrown along (vx, vy) with `spread` px/s of scatter. */
  burst: (kind: number, n: number, x: number, y: number, o: { r?: number; vx?: number; vy?: number; spread?: number; size: number; life?: number }) => void;
  drop: (c: Crystal, vx: number, vy: number) => void;
  dropIcicle: (c: Icicle) => void;
  /** Moves all to time `t`; 0 = nothing moves, 1 = rubble shrinks away, 2 = something drifts or drips, 3 = plates and needles fly. */
  step: (t: number, dt: number) => Stir;
  /** When something that lies still begins to go (s), Infinity if nothing. */
  next: () => number;
  write: (t: number) => void;
}

/** `foot`: from where to where broken ice comes to rest at `floor`; beside it, it falls on out of the picture. */
export function createDebris(width: number, floor: number, foot: readonly [number, number], k: number, rng: () => number): Debris {
  const slabs: Slab[] = [];
  let bits: Bit[] = [];
  const loose: Loose[] = [];
  const plates = new Float32Array(MAX_CORNERS * PLATE);
  const out = new Float32Array(MAX_BITS * BIT);
  const fronds = new Float32Array(MAX_LOOSE * FROND);
  const BIN = 7;
  const heap = new Float32Array(Math.ceil(width / BIN) + 2);
  let [corners, drawn, thrown, now] = [0, 0, 0, 0];
  const GO = 0.7;

  const burst: Debris["burst"] = (kind, n, x, y, { r = 0, vx = 0, vy = 0, spread = 0, size, life = 1 }) => {
    for (let i = 0; i < n && bits.length < MAX_BITS; i++) {
      const [a, q, b, s] = [rng() * 6.283, Math.sqrt(rng()) * r, rng() * 6.283, Math.sqrt(rng()) * spread];
      bits.push({
        kind,
        x: x + Math.cos(a) * q,
        y: y + Math.sin(a) * q,
        vx: vx + Math.cos(b) * s,
        vy: vy + Math.sin(b) * s,
        size: size * (0.45 + rng() * rng() * rng() * 2),
        turn: kind === DROP ? 0 : rng() * 6.283,
        spin: (rng() - 0.5) * (kind === CHIP ? 22 : kind === CURL ? 14 : 0.3),
        stretch: kind === CHIP ? 0.5 + rng() * 0.5 : kind === CURL ? 0.6 + rng() * 0.4 : kind === MIST ? 0.5 + rng() * 0.2 : 1,
        seed: rng(),
        born: now,
        until: now + life * (0.6 + rng() * 0.8),
        floor: floor - rng() * 3 * k,
        rest: false,
        bin: -1,
      });
    }
  };
  const shatter = (x: number, y: number, vx: number, size: number) => {
    if (x < foot[0] || x > foot[1]) return;
    const n = clamp(Math.round(size * 0.16), 1, 6);
    burst(CHIP, n, x, y, { r: size * 0.5, vx: vx * 0.5, vy: -95 * k, spread: 150 * k, size: clamp(size * 0.19, 1.8, 5 * k), life: 3.4 });
    burst(POWDER, Math.ceil(n * 0.3), x, y - 5 * k, { r: size * 0.4, vx: vx * 0.2, vy: -46, spread: 50, size: size * 0.26 + 3, life: 0.6 });
  };

  return {
    plates,
    corners: () => corners,
    bits: out,
    bitCount: () => drawn,
    fronds,
    frondCount: () => thrown,
    beads: [],
    burst,
    slab(list, vx, vy, vz, thick) {
      const [x, y] = [list.reduce((s, p) => s + p.x, 0) / list.length, list.reduce((s, p) => s + p.y, 0) / list.length];
      const a = rng() * 6.283;
      const tilt = 0.25 + rng() * 0.3;
      slabs.push({
        shape: list.map((p) => ({ x: p.x - x, y: p.y - y })),
        from: { x, y },
        x,
        y,
        z: 0,
        vx,
        vy,
        vz,
        ax: Math.cos(a) * Math.cos(tilt),
        ay: Math.sin(a) * Math.cos(tilt),
        az: Math.sin(tilt) * (rng() < 0.5 ? -1 : 1),
        turn: 0,
        spin: (3.4 + rng() * 5.5) * (rng() < 0.5 ? -1 : 1),
        thick,
        size: Math.max(...list.map((p) => Math.hypot(p.x - x, p.y - y))) * 1.6,
      });
    },
    drop(c, vx, vy) {
      if (loose.length < MAX_LOOSE) loose.push({ crystal: c, x: c.x, y: c.y, vx, vy, spin: (rng() - 0.5) * 9, turn: c.angle });
      else burst(CHIP, 2, c.x, c.y, { vx, vy, spread: 60, size: 2 * k, life: 2 });
    },
    dropIcicle(c) {
      if (loose.length < MAX_LOOSE) loose.push({ icicle: c, x: c.x, y: c.y, vx: (rng() - 0.5) * 16, vy: 10, spin: (rng() - 0.5) * 1.6, turn: Math.PI + c.bend });
    },
    step(t, dt) {
      now = t;
      let moving: Stir = 0;
      for (let i = slabs.length - 1; i >= 0; i--) {
        const s = slabs[i];
        s.vy += PULL * k * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        s.vz -= 160 * dt;
        s.turn += s.spin * dt;
        moving = 3;
        if (s.y + s.size * 0.22 > floor) {
          shatter(s.x, floor - 2, s.vx, s.size);
          slabs.splice(i, 1);
        }
      }
      for (let i = loose.length - 1; i >= 0; i--) {
        const s = loose[i];
        s.vy += PULL * k * ("crystal" in s ? 0.62 : 1) * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.turn += s.spin * dt;
        moving = 3;
        const long = "crystal" in s ? s.crystal.length * s.crystal.grown : s.icicle.length;
        const low = Math.max(s.y, s.y - Math.cos(s.turn) * long);
        if (low > floor) {
          shatter(s.x + Math.sin(s.turn) * long * 0.5, floor - 2, s.vx, clamp(long * 0.75, 6, 24));
          loose.splice(i, 1);
        }
      }
      for (const b of bits) {
        if (b.rest) {
          if (t > b.until - GO && !moving) moving = 1;
          continue;
        }
        if (moving < 2) moving = 2;
        const heavy = b.kind === CHIP || b.kind === DROP ? 1 : b.kind === CURL ? 0.55 : b.kind === POWDER ? 0.09 : b.kind === DUST ? 0.016 : 0.006;
        const drag = b.kind === CHIP || b.kind === DROP ? 0.4 : b.kind === CURL ? 1.6 : b.kind === POWDER ? 3.2 : 1.5;
        b.vy += PULL * k * heavy * dt;
        b.vx -= b.vx * Math.min(1, drag * dt);
        b.vy -= b.vy * Math.min(1, drag * dt);
        if (b.kind === DUST) b.vx += Math.sin(t * 0.9 + b.seed * 30) * 9 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.turn += b.spin * dt;
        if (b.kind === POWDER || b.kind === MIST) b.size += b.size * dt * (b.kind === MIST ? 0.22 : 0.55);
        if (b.kind === DROP) b.stretch = clamp(1 + b.vy * 0.0032, 1, 2.6);
        if (b.kind > CURL) continue;
        const bin = clamp(Math.floor(b.x / BIN), 0, heap.length - 1);
        const ground = b.floor - (b.kind === DROP ? 0 : heap[bin]);
        if (b.y < ground || b.kind === POWDER) continue;
        if (b.kind !== DROP && (b.x < foot[0] || b.x > foot[1])) {
          // Beside the title there is nothing to land on: it is gone before it reaches the words.
          b.until = Math.min(b.until, t + GO);
          continue;
        }
        if (b.kind === DROP) {
          b.until = t;
          if (b.size > 1.1) burst(DROP, 3, b.x, ground - 1, { vy: -70, spread: 60, size: 0.7, life: 0.3 });
          continue;
        }
        b.y = ground;
        if (b.vy > 90) {
          b.vy *= -0.26;
          b.vx *= 0.55;
          b.spin *= 0.5;
        } else {
          b.rest = true;
          b.bin = bin;
          b.until = t + 1.4 + rng() * 2.4;
          heap[bin] = Math.min(10 * k, heap[bin] + b.size * 0.55);
        }
      }
      bits = bits.filter((b) => {
        if (t < b.until && b.x > -30 && b.x < width + 40) return true;
        if (b.bin >= 0) heap[b.bin] = Math.max(0, heap[b.bin] - b.size * 0.55);
        return false;
      });
      return moving;
    },
    next: () => bits.reduce((n, b) => Math.min(n, b.until - GO), Infinity),
    write(t) {
      corners = 0;
      slabs.sort((a, b) => a.z - b.z);
      for (const s of slabs) {
        const m = s.shape.length;
        if (corners + (m - 2) * 3 + m * 6 > MAX_CORNERS) break;
        // Turned about the slab's own axis: where its x, its y and its face point now.
        const [c, i] = [Math.cos(s.turn), Math.sin(s.turn)];
        const { ax, ay, az, shape, from } = s;
        const d = 1 - c;
        const [xx, xy, xz] = [c + ax * ax * d, az * i + ay * ax * d, -ay * i + az * ax * d];
        const [yx, yy, yz] = [-az * i + ax * ay * d, c + ay * ay * d, ax * i + az * ay * d];
        const [nx, ny, nz] = [ay * i + ax * az * d, -ax * i + ay * az * d, c + az * az * d];
        const put = (q: Point, fx: number, fy: number, fz: number, side: number, deep: number) => {
          const z = s.z + q.x * xz + q.y * yz - nz * deep;
          const far = 1 + z / 620;
          const at = corners++ * PLATE;
          plates[at] = s.x + (q.x * xx + q.y * yx - nx * deep) * far;
          plates[at + 1] = s.y + (q.x * xy + q.y * yy - ny * deep) * far;
          plates[at + 2] = z;
          plates[at + 3] = from.x + q.x;
          plates[at + 4] = from.y + q.y;
          plates[at + 5] = fx;
          plates[at + 6] = fy;
          plates[at + 7] = fz;
          plates[at + 8] = side;
        };
        for (let a = 0; a < m; a++) {
          const [p, q] = [shape[a], shape[(a + 1) % m]];
          const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
          const [u, v] = [(q.y - p.y) / l, (p.x - q.x) / l];
          const [fx, fy, fz] = [u * xx + v * yx, u * xy + v * yy, u * xz + v * yz];
          put(p, fx, fy, fz, 1, 0);
          put(q, fx, fy, fz, 1, 0);
          put(p, fx, fy, fz, 1, s.thick);
          put(q, fx, fy, fz, 1, 0);
          put(q, fx, fy, fz, 1, s.thick);
          put(p, fx, fy, fz, 1, s.thick);
        }
        for (let a = 1; a < m - 1; a++) {
          put(shape[0], nx, ny, nz, 0, 0);
          put(shape[a], nx, ny, nz, 0, 0);
          put(shape[a + 1], nx, ny, nz, 0, 0);
        }
      }
      drawn = 0;
      const put = (x: number, y: number, size: number, turn: number, kind: number, seed: number, on: number, stretch: number) => {
        const at = drawn++ * BIT;
        out[at] = x;
        out[at + 1] = y;
        out[at + 2] = size;
        out[at + 3] = turn;
        out[at + 4] = kind;
        out[at + 5] = seed;
        out[at + 6] = on;
        out[at + 7] = stretch;
      };
      for (const b of bits) {
        const life = Math.max(0.01, b.until - b.born);
        const [age, left] = [t - b.born, b.until - t];
        let [on, size] = [1, b.size];
        if (b.kind === CHIP || b.kind === CURL) size *= clamp(left / GO, 0, 1);
        else if (b.kind === POWDER) on = 0.24 * clamp(age / 0.06, 0, 1) * clamp(left / (life * 0.8), 0, 1);
        else if (b.kind === DUST) on = clamp(age / 0.25, 0, 1) * clamp(left / 1.2, 0, 1);
        else if (b.kind === MIST) on = 0.5 * clamp(age / (life * 0.35), 0, 1) * clamp(left / (life * 0.6), 0, 1);
        put(b.x, b.y, size, b.turn, b.kind, b.seed, on, b.stretch);
      }
      for (const b of this.beads) if (drawn < MAX_BITS) put(b.x, b.y, b.size, 0, DROP, 0.5, 1, 1.15 + b.v * 0.007);
      thrown = 0;
      for (const s of loose) {
        if ("crystal" in s) writeCrystal(fronds, thrown++ * FROND, { ...s.crystal, x: s.x, y: s.y, angle: s.turn });
        else writeIcicle(fronds, thrown++ * FROND, { ...s.icicle, x: s.x, y: s.y, bend: s.turn - Math.PI });
      }
    },
  };
}
