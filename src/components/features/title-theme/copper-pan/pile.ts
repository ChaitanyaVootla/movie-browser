/**
 * The slices as rigid discs with rounded edges: they slide, stack, lean, tip over and fly. Fourteen points round each rim are
 * kept off the pan, the worktop and every other slice, a few small steps per frame, so nothing ever lies inside anything else.
 * (Position-based: move, push apart, read the speed off what is left.) Pure.
 */
import { clamp, type Rng } from "../kit";
import { METAL, nearest, RIM_R, RIM_Y, RING, SLICES, STAND, type Near, type SliceDef } from "./shape";
import { axes, between, copyPose, still, turn, type Pose } from "./solid";

/** Fall, in pan radii per second squared: a little lazier than in a kitchen, so that the eye can follow. */
export const FALL = 27;
/** Small steps in a frame: many while things fly and land, fewer once they only settle. */
const STEPS = { fast: 5, slow: 3 } as const;
const POINTS = 14;
const RIM_POINTS = 44;
/** Wet slices on hot tin, on wood, on each other. */
const SLIP = { pan: 0.2, wood: 0.42, slice: 0.3 } as const;
/** At rest: nobody has got further than this in so many seconds. */
const REST = { way: 0.006, turn: 0.03, for: 0.3 } as const;

/** The points round a rim. No arrays are taken apart where these are used: it is done thousands of times a frame. */
const CS = Float64Array.from({ length: POINTS }, (_, i) => Math.cos((i / POINTS) * Math.PI * 2));
const SN = Float64Array.from({ length: POINTS }, (_, i) => Math.sin((i / POINTS) * Math.PI * 2));

export interface Slice extends Pose {
  def: SliceDef;
  /** Radius of the flat core; the edge is a tube of radius h round it. */
  core: number;
  im: number;
  /** Inverse inertia about a diameter, and about the axis. */
  ia: number;
  iz: number;
  was: Pose;
  vx: number;
  vy: number;
  vz: number;
  wx: number;
  wy: number;
  wz: number;
  /** Its axes now and before this step. */
  m: Float64Array;
  wm: Float64Array;
  /** Touched something in this frame; frames since it last did. */
  touch: boolean;
  air: number;
  /** Thrown out of the pan and still on its way: it turns over and is led back. */
  flying: boolean;
  /** Somebody else moves it: the hand, or the great moment. */
  held: boolean;
  /** Where it was when we last looked whether it lies still. */
  mark: Pose;
  /** For how long it has hardly moved; after a while it is taken to lie fast, until something hits it or the pan moves. */
  idle: number;
  fast: boolean;
  /** Its own share of any throw, so that they do not rise as one. */
  own: number;
  /** Lies outside the pan. */
  out: boolean;
  /** Could reach the worktop in this frame. */
  low: boolean;
}

export interface Bounds {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export interface Pile {
  slices: Slice[];
  /** One frame: the pan moved from its last pose to this one. */
  step: (dt: number, pan: Pose, aim: Aim) => void;
  /** Nothing moves any more. */
  readonly calm: boolean;
  /** Everything may move again; `lying`: it lies where it belongs, and only what is pushed moves. */
  wake: (lying?: boolean) => void;
  bounds: Bounds;
  /** The pan jumped (no throw): do not read a speed into it. */
  place: (pan: Pose) => void;
}

export interface Aim {
  /** Away from the hand, along the handle: that side goes up first and over. */
  ax: number;
  az: number;
  /** Half turns in the air. */
  turns: number;
  /** How much of the pan's speed goes into the throw: a hand on a mouse is slower than a wrist. */
  boost: number;
  /** 0 to 1: how firmly thrown slices are led back over the pan. */
  lead: number;
}

export function createPile(rng: Rng, poses?: readonly (readonly number[])[]): Pile {
  const slices: Slice[] = SLICES.map((def, i) => {
    const mass = def.r * def.r * def.h * 260;
    const p = poses?.[i];
    const s: Slice = {
      def, core: def.r - def.h, im: 1 / mass, ia: 1 / (mass * (def.r ** 2 / 4 + def.h ** 2 / 3)), iz: 2 / (mass * def.r ** 2),
      ...still(), was: still(), mark: still(), vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, m: new Float64Array(9), wm: new Float64Array(9),
      touch: false, air: 0, idle: 0, fast: false, flying: false, held: false, own: 0.9 + 0.2 * rng(), out: false, low: true,
    };
    if (p) [s.x, s.y, s.z, s.qx, s.qy, s.qz, s.qw] = p;
    axes(s, s.m);
    return s;
  });
  const bounds: Bounds = { x0: -3, x1: 3, z0: -1.4, z1: 1.4 };
  const from = still();
  const [panNow, panWas] = [still(), still()];
  const [pm, pw] = [new Float64Array(9), new Float64Array(9)];
  const near: Near = { d: 0, r: 0, y: 0 };
  const pairs: number[] = [];
  const gaps = new Float64Array(POINTS);
  /** Of the last near spot: from the middle of the one, from the middle of the other, the way between. */
  const hit = new Float64Array(9);
  let quiet = 0;
  let hurried = 0;
  let since = 0;
  let placed = false;

  /** How far a push of 1 along n at r moves the slice there. */
  function give(s: Slice, rx: number, ry: number, rz: number, nx: number, ny: number, nz: number): number {
    if (s.held || s.fast) return 0;
    const cx = ry * nz - rz * ny;
    const cy = rz * nx - rx * nz;
    const cz = rx * ny - ry * nx;
    const a = cx * s.m[6] + cy * s.m[7] + cz * s.m[8];
    return s.im + s.ia * (cx * cx + cy * cy + cz * cz) + (s.iz - s.ia) * a * a;
  }
  function move(s: Slice, rx: number, ry: number, rz: number, nx: number, ny: number, nz: number, l: number): void {
    if (s.held || s.fast) return;
    s.x += nx * l * s.im;
    s.y += ny * l * s.im;
    s.z += nz * l * s.im;
    const cx = (ry * nz - rz * ny) * l;
    const cy = (rz * nx - rx * nz) * l;
    const cz = (rx * ny - ry * nx) * l;
    const a = (cx * s.m[6] + cy * s.m[7] + cz * s.m[8]) * (s.iz - s.ia);
    turn(s, cx * s.ia + a * s.m[6], cy * s.ia + a * s.m[7], cz * s.ia + a * s.m[8]);
    axes(s, s.m);
  }
  /** Pushes `a` off along n by `c` at r (from its middle); `b` takes its part, or the other side moved by o in this step. */
  function part(a: Slice, rx: number, ry: number, rz: number, b: Slice | null, sx: number, sy: number, sz: number, nx: number, ny: number, nz: number, c: number, ox: number, oy: number, oz: number, slip: number): void {
    // Where the two spots were before this step, seen from their bodies.
    const m = a.m;
    const wm = a.wm;
    const u = rx * m[0] + ry * m[1] + rz * m[2];
    const v = rx * m[3] + ry * m[4] + rz * m[5];
    const w = rx * m[6] + ry * m[7] + rz * m[8];
    const px = a.was.x + u * wm[0] + v * wm[3] + w * wm[6];
    const py = a.was.y + u * wm[1] + v * wm[4] + w * wm[7];
    const pz = a.was.z + u * wm[2] + v * wm[5] + w * wm[8];
    let dx = a.x + rx - px - ox;
    let dy = a.y + ry - py - oy;
    let dz = a.z + rz - pz - oz;
    if (b) {
      const bu = sx * b.m[0] + sy * b.m[1] + sz * b.m[2];
      const bv = sx * b.m[3] + sy * b.m[4] + sz * b.m[5];
      const bw = sx * b.m[6] + sy * b.m[7] + sz * b.m[8];
      dx -= b.x + sx - (b.was.x + bu * b.wm[0] + bv * b.wm[3] + bw * b.wm[6]);
      dy -= b.y + sy - (b.was.y + bu * b.wm[1] + bv * b.wm[4] + bw * b.wm[7]);
      dz -= b.z + sz - (b.was.z + bu * b.wm[2] + bv * b.wm[5] + bw * b.wm[8]);
    }
    const sum = give(a, rx, ry, rz, nx, ny, nz) + (b ? give(b, sx, sy, sz, nx, ny, nz) : 0);
    if (sum <= 0) return;
    const l = c / sum;
    move(a, rx, ry, rz, nx, ny, nz, l);
    if (b) move(b, sx, sy, sz, nx, ny, nz, -l);
    const along = dx * nx + dy * ny + dz * nz;
    dx -= along * nx;
    dy -= along * ny;
    dz -= along * nz;
    const far = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (far < 1e-7) return;
    const tx = -dx / far;
    const ty = -dy / far;
    const tz = -dz / far;
    const all = give(a, rx, ry, rz, tx, ty, tz) + (b ? give(b, sx, sy, sz, tx, ty, tz) : 0);
    if (all <= 0) return;
    const f = Math.min(far / all, slip * l);
    move(a, rx, ry, rz, tx, ty, tz, f);
    if (b) move(b, sx, sy, sz, tx, ty, tz, -f);
  }

  function offPan(s: Slice): void {
    const reach = s.def.h + METAL;
    const x = s.x - panNow.x;
    const y = s.y - panNow.y;
    const z = s.z - panNow.z;
    const ly = x * pm[3] + y * pm[4] + z * pm[5];
    if (ly > RIM_Y + s.def.r + reach || ly < -s.def.r - reach) return;
    const cx = x * pm[0] + y * pm[1] + z * pm[2];
    const cz = x * pm[6] + y * pm[7] + z * pm[8];
    const rho = Math.sqrt(cx * cx + cz * cz);
    if (rho > RIM_R + s.def.r + reach) return;
    for (let k = 0; k < POINTS; k++) {
      const c = CS[k];
      const d = SN[k];
      const rx = s.core * (c * s.m[0] + d * s.m[3]);
      const ry = s.core * (c * s.m[1] + d * s.m[4]);
      const rz = s.core * (c * s.m[2] + d * s.m[5]);
      const wx = s.x + rx - panNow.x;
      const wy = s.y + ry - panNow.y;
      const wz = s.z + rz - panNow.z;
      const h = wx * pm[3] + wy * pm[4] + wz * pm[5];
      if (h > RIM_Y + reach || h < -reach) continue;
      const u = wx * pm[0] + wy * pm[1] + wz * pm[2];
      const v = wx * pm[6] + wy * pm[7] + wz * pm[8];
      const r = Math.sqrt(u * u + v * v);
      nearest(r, h, near);
      if (near.d >= reach) continue;
      const e = r > 1e-6 ? (near.r * u) / r : 0;
      const f = r > 1e-6 ? (near.r * v) / r : 0;
      const nx = e * pm[0] + near.y * pm[3] + f * pm[6];
      const ny = e * pm[1] + near.y * pm[4] + f * pm[7];
      const nz = e * pm[2] + near.y * pm[5] + f * pm[8];
      // The same spot of the metal a step ago.
      const ox = wx + panNow.x - (panWas.x + u * pw[0] + h * pw[3] + v * pw[6]);
      const oy = wy + panNow.y - (panWas.y + u * pw[1] + h * pw[4] + v * pw[7]);
      const oz = wz + panNow.z - (panWas.z + u * pw[2] + h * pw[5] + v * pw[8]);
      part(s, rx, ry, rz, null, 0, 0, 0, nx, ny, nz, reach - near.d, ox, oy, oz, SLIP.pan);
      s.touch = true;
    }
    if (rho + s.def.r < RIM_R || Math.abs(ly - RIM_Y) > s.def.r) return;
    // A slice across the rim lies on the rim's own line, between its own points.
    const [mid, wide] = [Math.atan2(cz, cx), Math.asin(Math.min(1, s.def.r / RIM_R)) + 0.08];
    const n = Math.ceil((wide * RIM_POINTS) / Math.PI);
    for (let k = 0; k <= n; k++) {
      const a = mid - wide + (2 * wide * k) / n;
      const [u, v] = [RIM_R * Math.cos(a), RIM_R * Math.sin(a)];
      const qx = panNow.x + u * pm[0] + RIM_Y * pm[3] + v * pm[6];
      const qy = panNow.y + u * pm[1] + RIM_Y * pm[4] + v * pm[7];
      const qz = panNow.z + u * pm[2] + RIM_Y * pm[5] + v * pm[8];
      const [dx, dy, dz] = [qx - s.x, qy - s.y, qz - s.z];
      const w = dx * s.m[6] + dy * s.m[7] + dz * s.m[8];
      if (Math.abs(w) >= reach) continue;
      const [rx, ry, rz] = [dx - w * s.m[6], dy - w * s.m[7], dz - w * s.m[8]];
      if (rx * rx + ry * ry + rz * rz > s.core * s.core) continue;
      const side = w > 0 ? -1 : 1;
      const ox = qx - (panWas.x + u * pw[0] + RIM_Y * pw[3] + v * pw[6]);
      const oy = qy - (panWas.y + u * pw[1] + RIM_Y * pw[4] + v * pw[7]);
      const oz = qz - (panWas.z + u * pw[2] + RIM_Y * pw[5] + v * pw[8]);
      part(s, rx, ry, rz, null, 0, 0, 0, side * s.m[6], side * s.m[7], side * s.m[8], reach - Math.abs(w), ox, oy, oz, SLIP.pan * 0.5);
      s.touch = true;
    }
  }

  function offWood(s: Slice): void {
    const { h, r } = s.def;
    if (s.y > RING.top + r + h || !s.low) return;
    for (let k = 0; k < POINTS; k++) {
      const c = CS[k];
      const d = SN[k];
      const rx = s.core * (c * s.m[0] + d * s.m[3]);
      const ry = s.core * (c * s.m[1] + d * s.m[4]);
      const rz = s.core * (c * s.m[2] + d * s.m[5]);
      const px = s.x + rx;
      const py = s.y + ry;
      const pz = s.z + rz;
      if (py < h) {
        part(s, rx, ry, rz, null, 0, 0, 0, 0, 1, 0, h - py, 0, 0, 0, SLIP.wood);
        s.touch = true;
      }
      const rho = Math.sqrt(px * px + pz * pz);
      if (py < RING.top && rho < RING.radius + h && rho > 1e-4) {
        // Never from below: the flame is there.
        part(s, rx, ry, rz, null, 0, 0, 0, px / rho, 0, pz / rho, Math.min(RING.radius + h - rho, 0.03), 0, 0, 0, 0.1);
        s.touch = true;
      }
    }
    if (s.y > STAND || (Math.hypot(s.x - panNow.x, s.z - panNow.z) < RIM_R && s.y > panNow.y)) return;
    const over = (v: number, lo: number, hi: number) => (v < lo ? lo - v : v > hi ? hi - v : 0) * 0.2;
    s.x += over(s.x, bounds.x0 + r, bounds.x1 - r);
    s.z += over(s.z, bounds.z0 + r, bounds.z1 - r);
  }

  /** The rim points of `a` against the whole of `b`. */
  function apart(a: Slice, b: Slice): void {
    const reach = a.def.h + b.def.h;
    const far = b.core + reach;
    // Far off its plane, and not tipped enough to reach it.
    const off = (a.x - b.x) * b.m[6] + (a.y - b.y) * b.m[7] + (a.z - b.z) * b.m[8];
    const flat = a.m[6] * b.m[6] + a.m[7] * b.m[7] + a.m[8] * b.m[8];
    if (Math.abs(off) > reach + a.core * Math.sqrt(Math.max(0, 1 - flat * flat))) return;
    let best = Infinity;
    let at = -1;
    // How high each point of the rim lies over the other's plane: most are out of reach by that alone.
    const up = a.core * (a.m[0] * b.m[6] + a.m[1] * b.m[7] + a.m[2] * b.m[8]);
    const vp = a.core * (a.m[3] * b.m[6] + a.m[4] * b.m[7] + a.m[5] * b.m[8]);
    const cut = reach * 1.9;
    for (let k = 0; k < POINTS; k++) {
      const w = Math.abs(off + up * CS[k] + vp * SN[k]);
      const l = w > cut ? w : gap(a, b, CS[k], SN[k], far, reach);
      gaps[k] = l;
      if (l < best) {
        best = l;
        at = k;
      }
      if (l < reach) press(a, b, reach - l);
    }
    if (at < 0 || best > cut) return;
    // Two edges that cross may do so between two points: once more where they come closest.
    const [l0, l1] = [gaps[(at + POINTS - 1) % POINTS], gaps[(at + 1) % POINTS]];
    const bend = l0 - 2 * best + l1;
    if (!(bend > 1e-6) || bend > 9) return;
    const angle = ((at + clamp((0.5 * (l0 - l1)) / bend, -0.5, 0.5)) / POINTS) * Math.PI * 2;
    const l = gap(a, b, Math.cos(angle), Math.sin(angle), far, reach);
    if (l < reach) press(a, b, reach - l);
  }

  /** From the point at (c, d) on the rim of `a` to the core of `b`; where they are nearest goes into `hit`. */
  function gap(a: Slice, b: Slice, c: number, d: number, far: number, reach: number): number {
    const m = a.m;
    const n = b.m;
    const rx = a.core * (c * m[0] + d * m[3]);
    const ry = a.core * (c * m[1] + d * m[4]);
    const rz = a.core * (c * m[2] + d * m[5]);
    const x = a.x + rx - b.x;
    const y = a.y + ry - b.y;
    const z = a.z + rz - b.z;
    const w = x * n[6] + y * n[7] + z * n[8];
    const u = x * n[0] + y * n[1] + z * n[2];
    const v = x * n[3] + y * n[4] + z * n[5];
    const rho = Math.sqrt(u * u + v * v);
    const over = Math.max(0, rho - b.core);
    const l = Math.sqrt(over * over + w * w);
    if (l >= reach || rho > far) return l;
    const k = rho > b.core ? b.core / rho : 1;
    const qu = u * k;
    const qv = v * k;
    hit[0] = rx;
    hit[1] = ry;
    hit[2] = rz;
    hit[3] = qu * n[0] + qv * n[3];
    hit[4] = qu * n[1] + qv * n[4];
    hit[5] = qu * n[2] + qv * n[5];
    if (l < 1e-6) {
      hit[6] = n[6];
      hit[7] = n[7];
      hit[8] = n[8];
    } else {
      hit[6] = (x - hit[3]) / l;
      hit[7] = (y - hit[4]) / l;
      hit[8] = (z - hit[5]) / l;
    }
    return l;
  }

  function press(a: Slice, b: Slice, deep: number): void {
    part(a, hit[0], hit[1], hit[2], b, hit[3], hit[4], hit[5], hit[6], hit[7], hit[8], deep, 0, 0, 0, SLIP.slice);
    if (a.fast !== b.fast && Math.abs(a.vx - b.vx) + Math.abs(a.vy - b.vy) + Math.abs(a.vz - b.vz) > 0.9) a.fast = b.fast = false;
    // What lies on something that lies still has landed too.
    if (b.touch) a.touch = true;
    if (a.touch) b.touch = true;
  }

  function tiny(dt: number): void {
    for (const s of slices) {
      copyPose(s, s.was);
      s.wm.set(s.m);
      if (s.held || s.fast) continue;
      s.vy -= FALL * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      turn(s, s.wx * dt, s.wy * dt, s.wz * dt);
      axes(s, s.m);
    }
    for (let i = 0; i < pairs.length; i += 2) {
      const [a, b] = [slices[pairs[i]], slices[pairs[i + 1]]];
      if ((a.held || a.fast) && (b.held || b.fast)) continue;
      apart(a, b);
      apart(b, a);
    }
    for (const s of slices) {
      if (s.held || s.fast) continue;
      offPan(s);
      offWood(s);
    }
    const per = 1 / dt;
    for (const s of slices) {
      if (s.held || s.fast) continue;
      const { was } = s;
      s.vx = (s.x - was.x) * per;
      s.vy = (s.y - was.y) * per;
      s.vz = (s.z - was.z) * per;
      // The turn between the two, as a vector.
      const x = -s.qw * was.qx + s.qx * was.qw - s.qy * was.qz + s.qz * was.qy;
      const y = -s.qw * was.qy + s.qx * was.qz + s.qy * was.qw - s.qz * was.qx;
      const z = -s.qw * was.qz - s.qx * was.qy + s.qy * was.qx + s.qz * was.qw;
      const w = s.qw * was.qw + s.qx * was.qx + s.qy * was.qy + s.qz * was.qz;
      const k = (w < 0 ? -2 : 2) * per;
      s.wx = x * k;
      s.wy = y * k;
      s.wz = z * k;
    }
  }

  /** Just left the pan going up: from here it turns over by itself, by whole halves, and comes down over the pan. */
  function launch(s: Slice, aim: Aim): void {
    s.flying = true;
    s.vy *= s.own * aim.boost;
    const rise = Math.max(0, s.vy);
    const time = (2 * rise) / FALL;
    if (time < 0.16) return;
    const speed = (Math.PI * aim.turns * (0.94 + 0.12 * rng())) / time;
    // About the line across the handle: the far side comes up and over, towards the hand.
    const [x, z] = [aim.az, -aim.ax];
    const askew = 0.22 * (rng() - 0.5);
    s.wx = s.wx * 0.2 + speed * (x + askew * aim.ax);
    s.wy = s.wy * 0.2 + speed * askew;
    s.wz = s.wz * 0.2 + speed * (z + askew * aim.az);
  }

  function lead(s: Slice, dt: number, aim: Aim): void {
    const top = STAND * 0.2 + panNow.y + 0.12;
    const drop = s.y - top;
    const left = (s.vy + Math.sqrt(Math.max(0, s.vy * s.vy + 2 * FALL * Math.max(0, drop)))) / FALL;
    if (left < 0.05) return;
    // Over the pan, but where it came from: they do not all fall on one spot.
    const [ox, oz] = [s.x - panNow.x, s.z - panNow.z];
    const off = Math.hypot(ox, oz);
    if (off > 2.1) return;
    const keep = off > 0.5 ? 0.5 / off : 1;
    const [gx, gz] = [panNow.x + ox * keep, panNow.z + oz * keep];
    const k = Math.min(1, aim.lead * 9 * dt);
    s.vx += clamp((gx - s.x) / left - s.vx, -4, 4) * k;
    s.vz += clamp((gz - s.z) / left - s.vz, -4, 4) * k;
  }

  function moved(s: Slice): boolean {
    const { mark } = s;
    const same = Math.abs(s.qx * mark.qx + s.qy * mark.qy + s.qz * mark.qz + s.qw * mark.qw);
    return Math.abs(s.x - mark.x) + Math.abs(s.y - mark.y) + Math.abs(s.z - mark.z) > REST.way || same < Math.cos(REST.turn / 2);
  }

  function step(dt: number, pan: Pose, aim: Aim): void {
    if (dt <= 0) return;
    if (!placed) {
      copyPose(pan, from);
      placed = true;
    }
    const jolt = Math.abs(pan.x - from.x) + Math.abs(pan.y - from.y) + Math.abs(pan.z - from.z) + Math.abs(pan.qx - from.qx) + Math.abs(pan.qz - from.qz);
    if (jolt > 0.004 * dt) for (const s of slices) s.fast &&= s.out;
    pairs.length = 0;
    for (let i = 0; i < slices.length; i++) {
      const a = slices[i];
      a.touch = a.fast;
      a.low = a.y - a.def.r - a.def.h + Math.min(0, a.vy) * dt < RING.top;
      for (let j = i + 1; j < slices.length; j++) {
        const b = slices[j];
        const room = a.def.r + b.def.r + 0.08 + (Math.abs(a.vx - b.vx) + Math.abs(a.vy - b.vy) + Math.abs(a.vz - b.vz)) * dt;
        const [x, y, z] = [a.x - b.x, a.y - b.y, a.z - b.z];
        if (x * x + y * y + z * z < room * room) pairs.push(i, j);
      }
    }
    const steps = hurried > 0 ? STEPS.fast : STEPS.slow;
    const h = dt / steps;
    between(from, pan, 0, panNow);
    axes(panNow, pm);
    for (let k = 1; k <= steps; k++) {
      copyPose(panNow, panWas);
      pw.set(pm);
      between(from, pan, k / steps, panNow);
      axes(panNow, pm);
      tiny(h);
    }
    copyPose(pan, from);

    since += dt;
    hurried = jolt > 0.4 * dt ? 0.3 : hurried - dt;
    let busy = false;
    for (const s of slices) {
      if (s.held) {
        busy = true;
        continue;
      }
      if (s.fast) {
        s.touch = true;
        continue;
      }
      const speed = Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.vz) + (Math.abs(s.wx) + Math.abs(s.wy) + Math.abs(s.wz)) * s.def.r;
      if (speed > 0.55 || s.air > 3) s.idle = 0;
      else if (s.touch) s.idle += dt;
      if (s.idle > 0.3 && jolt < 0.004 * dt) {
        s.fast = true;
        s.vx = s.vy = s.vz = s.wx = s.wy = s.wz = 0;
      }
      if (s.touch) {
        s.air = 0;
        s.flying = false;
        // Wet things do not rattle, and a disc on its edge does not roll for ever.
        const k = Math.exp(-dt * (3.2 + 40 * s.idle));
        const f = Math.exp(-dt * (1.1 + 30 * s.idle));
        s.wx *= k;
        s.wy *= k;
        s.wz *= k;
        s.vx *= f;
        s.vz *= f;
      } else {
        s.air++;
        if (s.air === 2 && !s.flying && s.vy > 1.7 && s.y > pan.y) launch(s, aim);
        if (s.flying) lead(s, dt, aim);
      }
      const rho = Math.hypot(s.x - pan.x, s.z - pan.z);
      s.out = !s.flying && s.touch && (rho > RIM_R + 0.1 || s.y < pan.y - 0.1);
      if (!s.touch || Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.vz) > 1.2) hurried = Math.max(hurried, 0.12);
      busy ||= !s.touch || moved(s);
    }
    // Whatever still creeps by then has had its time.
    if (since > 3.4 && slices.every((s) => s.air < 8 && !s.held)) busy = false;
    quiet = busy ? 0 : quiet + dt;
    if (busy) for (const s of slices) copyPose(s, s.mark);
  }

  return {
    slices,
    bounds,
    step,
    get calm() {
      return quiet > REST.for;
    },
    wake(lying = false) {
      quiet = 0;
      since = 0;
      for (const s of slices) {
        s.fast = lying;
        s.idle = 0;
      }
    },
    place(pan) {
      copyPose(pan, from);
      placed = true;
    },
  };
}
