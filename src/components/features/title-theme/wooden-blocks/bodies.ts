/**
 * Wooden cubes that fall, tumble and knock into each other (pure). Units: one cube is 1 wide and weighs 1, y is up, the
 * floor is 0, z comes towards us. Those at home stand still until something hits them; `move` leads one through the air.
 */
export type V3 = [number, number, number];
export type Quat = [x: number, y: number, z: number, w: number];

export const mul = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const turn = (axis: V3, angle: number): Quat => {
  const s = Math.sin(angle / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
};
const unit = (q: Quat): Quat => {
  const l = Math.hypot(...q) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** `v` turned by `q`; `back` undoes it. */
export function rotate(q: Quat, v: V3, back = false): V3 {
  const u: V3 = back ? [-q[0], -q[1], -q[2]] : [q[0], q[1], q[2]];
  const w = cross(u, v).map((c) => 2 * c) as V3;
  const c = cross(u, w);
  return [v[0] + q[3] * w[0] + c[0], v[1] + q[3] * w[1] + c[1], v[2] + q[3] * w[2] + c[2]];
}
function slerp(a: Quat, b: Quat, t: number): Quat {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = d < 0 ? -1 : 1;
  d = Math.min(1, Math.abs(d));
  const angle = Math.acos(d);
  const [p, r] = angle < 1e-3 ? [1 - t, t] : [Math.sin((1 - t) * angle) / Math.sin(angle), Math.sin(t * angle) / Math.sin(angle)];
  return unit([a[0] * p + b[0] * r * s, a[1] * p + b[1] * r * s, a[2] * p + b[2] * r * s, a[3] * p + b[3] * r * s]);
}

export interface Pose {
  p: V3;
  q: Quat;
}
interface Way {
  from: Pose;
  to: Pose;
  /** Seconds it waits, then flies. */
  wait: number;
  long: number;
  t: number;
  /** How far above both ends it goes. */
  over: number;
  /** Whole turns on the way, round this axis. */
  spin: number;
  axis: V3;
  landed?: () => void;
}
export interface Cube extends Pose {
  home: Pose;
  v: V3;
  w: V3;
  /** home: stands; free: physics; moved: led by a way. */
  mode: "home" | "free" | "moved";
  /** Seconds it has hardly moved. */
  calm: number;
  way: Way | null;
  held: V3 | null;
}
export interface Room {
  left: number;
  right: number;
  back: number;
  front: number;
}

const G = 23;
const H = 1 / 240;
const HALF = 0.5;
const GRIP = 0.45;
/** Where a cube can touch: corners, middles of edges and faces. */
const TOUCH: V3[] = [];
for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) TOUCH.push([x * 0.49, y * 0.49, z * 0.49]);
const CORNERS = TOUCH.filter((c) => c.every((v) => v !== 0));

interface Contact {
  a: Cube;
  b: Cube | null;
  ra: V3;
  rb: V3;
  n: V3;
  depth: number;
  back: number;
  push: number;
}

export class Cubes {
  readonly list: Cube[];
  /** A cube has come down hard: at x, y, z, speed. */
  hit: ((c: Cube, at: V3, speed: number) => void) | null = null;
  private rest = 0;

  constructor(homes: readonly Pose[], private readonly room: Room) {
    this.list = homes.map((h) => ({ home: h, p: [...h.p], q: [...h.q], v: [0, 0, 0], w: [0, 0, 0], mode: "home", calm: 0, way: null, held: null }));
  }

  /** From now on it falls and rolls by itself. */
  free(c: Cube): void {
    if (c.mode === "free") return;
    c.mode = "free";
    c.way = null;
    c.calm = 0;
  }
  push(c: Cube, v: V3, w: V3): void {
    this.free(c);
    c.calm = 0;
    for (let i = 0; i < 3; i++) {
      c.v[i] += v[i];
      c.w[i] += w[i];
    }
  }
  move(c: Cube, to: Pose, how: { wait?: number; long: number; over: number; spin?: number; axis?: V3; landed?: () => void }): void {
    c.mode = "moved";
    c.held = null;
    c.way = { from: { p: [...c.p], q: [...c.q] }, to, wait: how.wait ?? 0, long: how.long, over: how.over, spin: how.spin ?? 0, axis: how.axis ?? [1, 0, 0], t: 0, landed: how.landed };
  }
  /** All that lie about have come to rest. */
  quiet(): boolean {
    return this.list.every((c) => c.mode === "home" || (c.mode === "free" && c.calm > 0.12 && !c.held));
  }

  /** True while anything moves. */
  step(dt: number): boolean {
    for (const c of this.list) if (c.way) this.lead(c, c.way, dt);
    const free = this.list.filter((c) => c.mode === "free");
    if (free.some((c) => c.calm < 0.5 || c.held)) {
      this.rest += Math.min(dt, 0.05);
      while (this.rest >= H) {
        this.rest -= H;
        this.tick();
      }
    }
    return this.list.some((c) => c.mode === "moved" || (c.mode === "free" && (c.calm < 0.5 || c.held !== null)));
  }

  private lead(c: Cube, way: Way, dt: number): void {
    way.t += dt;
    const { from, to } = way;
    if (way.t < way.wait) {
      // It gathers itself before it jumps.
      const near = Math.max(0, 1 - (way.wait - way.t) / 0.16);
      const lean = Math.sin(near * Math.PI) * 0.13;
      c.q = mul(turn([0, 0, 1], lean), from.q);
      c.p = [from.p[0], from.p[1] + Math.abs(lean) * 0.42, from.p[2]];
      return;
    }
    const t = Math.min(1, (way.t - way.wait) / way.long);
    const [a, b] = [from.p, to.p];
    // A thrown body: even speed across, a parabola up and down through both ends.
    const top = Math.max(a[1], b[1]) + way.over;
    const [up, down] = [Math.sqrt(top - a[1]), Math.sqrt(Math.max(1e-4, top - b[1]))];
    const s = t * (up + down) - up;
    c.p = [a[0] + (b[0] - a[0]) * t, top - s * s, a[2] + (b[2] - a[2]) * t];
    const r = Math.min(1, t / 0.94);
    const k = r * (1.35 - 0.35 * r);
    c.q = mul(turn(way.axis, way.spin * Math.PI * 2 * k), slerp(from.q, to.q, k));
    if (t < 1) return;
    c.p = [...to.p];
    c.q = [...to.q];
    c.v = [0, 0, 0];
    c.w = [0, 0, 0];
    c.way = null;
    c.mode = "home";
    this.hit?.(c, [c.p[0], c.p[1] - HALF, c.p[2] + HALF], 4 + 2 * way.over);
    way.landed?.();
  }

  private tick(): void {
    const { list, room } = this;
    const contacts: Contact[] = [];
    for (const c of list) {
      if (c.mode !== "free") continue;
      c.v[1] -= G * H;
      if (c.held) {
        for (let i = 0; i < 3; i++) {
          c.v[i] += ((c.held[i] - c.p[i]) * 16 - c.v[i]) * Math.min(1, 26 * H);
          c.w[i] *= 1 - 3.5 * H;
        }
        c.v[1] += G * H;
        c.calm = 0;
      }
      for (const k of CORNERS) {
        const r = rotate(c.q, k);
        const [x, y, z] = [c.p[0] + r[0], c.p[1] + r[1], c.p[2] + r[2]];
        const wall = (n: V3, depth: number) => {
          if (depth > 0) contacts.push({ a: c, b: null, ra: r, rb: r, n, depth, back: 0, push: 0 });
        };
        wall([0, 1, 0], -y + 0.01);
        wall([0, 0, 1], room.back - z);
        wall([0, 0, -1], z - room.front);
        wall([1, 0, 0], room.left - x);
        wall([-1, 0, 0], x - room.right);
      }
    }
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = [list[i], list[j]];
        if ((a.mode !== "free" && b.mode !== "free") || a.mode === "moved" || b.mode === "moved") continue;
        if (Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]) > 1.72) continue;
        this.touch(a, b, contacts);
        this.touch(b, a, contacts);
      }
    }
    for (const k of contacts) {
      const speed = -dot(k.n, this.at(k));
      k.back = speed > 1.4 ? 0.27 * speed : 0;
      if (speed > 3 && !k.b && k.n[1] > 0.5) this.hit?.(k.a, [k.a.p[0] + k.ra[0], 0, k.a.p[2] + k.ra[2]], speed);
    }
    for (let round = 0; round < 6; round++) for (const k of contacts) this.solve(k);
    for (const c of list) {
      if (c.mode !== "free") continue;
      for (let i = 0; i < 3; i++) {
        c.p[i] += c.v[i] * H;
        c.w[i] *= 1 - 0.35 * H;
      }
      const s = mul([c.w[0], c.w[1], c.w[2], 0], c.q);
      c.q = unit([c.q[0] + s[0] * H / 2, c.q[1] + s[1] * H / 2, c.q[2] + s[2] * H / 2, c.q[3] + s[3] * H / 2]);
      const busy = Math.hypot(...c.v) + Math.hypot(...c.w) * 0.5 > 0.34;
      c.calm = busy ? 0 : c.calm + H;
      if (c.calm > 0.5 && !c.held) {
        c.v = [0, 0, 0];
        c.w = [0, 0, 0];
      }
    }
    // Pressed into each other: apart again, softly.
    for (const k of contacts) {
      const much = Math.max(0, k.depth - 0.008) * 0.12;
      const both = k.b?.mode === "free";
      for (let i = 0; i < 3; i++) {
        if (k.a.mode === "free") k.a.p[i] += k.n[i] * much * (both ? 0.5 : 1);
        if (both && k.b) k.b.p[i] -= k.n[i] * much * (k.a.mode === "free" ? 0.5 : 1);
      }
    }
  }

  /** Where points of `a` are inside `b`. */
  private touch(a: Cube, b: Cube, out: Contact[]): void {
    for (const t of TOUCH) {
      const r = rotate(a.q, t);
      const d: V3 = [a.p[0] + r[0] - b.p[0], a.p[1] + r[1] - b.p[1], a.p[2] + r[2] - b.p[2]];
      const l = rotate(b.q, d, true);
      const gaps = l.map((v) => HALF - Math.abs(v));
      const depth = Math.min(...gaps);
      if (depth <= 0) continue;
      const axis = gaps.indexOf(depth);
      const n: V3 = [0, 0, 0];
      n[axis] = Math.sign(l[axis]) || 1;
      out.push({ a, b, ra: r, rb: d, n: rotate(b.q, n), depth, back: 0, push: 0 });
    }
  }
  /** Speed of the two against each other where they touch. */
  private at(k: Contact): V3 {
    const u = cross(k.a.w, k.ra);
    const w = k.b ? cross(k.b.w, k.rb) : [0, 0, 0];
    return [0, 1, 2].map((i) => k.a.v[i] + u[i] - (k.b ? k.b.v[i] + w[i] : 0)) as V3;
  }
  private solve(k: Contact): void {
    // Something hard hits one that stands: it stands no longer.
    const v = this.at(k);
    const speed = dot(v, k.n);
    if (speed < -1.1) for (const c of [k.a, k.b]) if (c?.mode === "home") this.free(c);
    const [ma, mb] = [k.a.mode === "free" ? 1 : 0, k.b?.mode === "free" ? 1 : 0];
    const kick = (dir: V3, much: number) => {
      const [ta, tb] = [cross(k.ra, dir), cross(k.rb, dir)];
      for (let i = 0; i < 3; i++) {
        if (ma) {
          k.a.v[i] += dir[i] * much;
          k.a.w[i] += ta[i] * much * 6;
        }
        if (mb && k.b) {
          k.b.v[i] -= dir[i] * much;
          k.b.w[i] -= tb[i] * much * 6;
        }
      }
    };
    const heavy = (dir: V3) => ma + mb + 6 * (ma * dot(cross(k.ra, dir), cross(k.ra, dir)) + mb * dot(cross(k.rb, dir), cross(k.rb, dir)));
    if (!ma && !mb) return;
    const was = k.push;
    k.push = Math.max(0, was + (k.back - speed) / heavy(k.n));
    kick(k.n, k.push - was);
    const s = this.at(k);
    const along = dot(s, k.n);
    const side: V3 = [s[0] - k.n[0] * along, s[1] - k.n[1] * along, s[2] - k.n[2] * along];
    const fast = Math.hypot(...side);
    if (fast < 1e-4) return;
    const dir: V3 = [side[0] / fast, side[1] / fast, side[2] / fast];
    kick(dir, -Math.min(fast / heavy(dir), GRIP * k.push * 0.4));
  }
}
