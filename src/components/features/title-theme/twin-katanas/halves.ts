/** What is left of a cut bullet: rigid pieces of the slug, each keeping one side of one or two planes. Pure. */
import type { Rng } from "../kit";
import { radiusAt, WHOLE, type Plane } from "./bullet";
import { add, cross, dot, qBack, qRotate, qSlerp, qSpin, unit, type Quat, type V3 } from "./space";

export interface Half {
  /** The middle of its own mass, in the air and in the slug's own axes. */
  com: V3;
  own: V3;
  v: V3;
  q: Quat;
  /** Turning, rad/s about world axes. */
  w: V3;
  size: number;
  a: Plane;
  b: Plane;
  seed: number;
  /** The fresh cut glows, 1 at first. */
  hot: number;
  age: number;
  /** In front of the blade that made it (1) or behind it (0). */
  front: number;
  bounces: number;
  /** Lies on a letter. */
  rest: boolean;
  /** 1 = there, on its way to 0 when it has to go. */
  life: number;
  going: boolean;
}

/** Points spread evenly through the slug, for the middle of any piece of it. */
const GRAINS: V3[] = [];
for (let x = -0.47; x < 0.5; x += 0.07) {
  for (let y = -0.27; y < 0.3; y += 0.09) for (let z = -0.27; z < 0.3; z += 0.09) if (Math.hypot(y, z) < radiusAt(x)) GRAINS.push([x, y, z]);
}
export function middleOf(a: Plane, b: Plane): V3 {
  let n = 0;
  const m: V3 = [0, 0, 0];
  for (const g of GRAINS) {
    if (a[0] * g[0] + a[1] * g[1] + a[2] * g[2] + a[3] < 0 || b[0] * g[0] + b[1] * g[1] + b[2] * g[2] + b[3] < 0) continue;
    n++;
    for (let i = 0; i < 3; i++) m[i] += g[i];
  }
  return n ? [m[0] / n, m[1] / n, m[2] / n] : [0, 0, 0];
}

const flip = (p: Plane): Plane => [-p[0], -p[1], -p[2], -p[3]];

/** The plane through `through` with the world normal `n`, in the slug's axes; it always passes well inside the slug. */
export function planeIn(q: Quat, at: V3, size: number, n: V3, through: V3): Plane {
  const o = qRotate(qBack(q), n);
  const most = 0.1 + 0.1 * Math.abs(o[0]);
  const d = Math.max(-most, Math.min(most, dot(n, add(at, through, -1)) / size));
  return [o[0], o[1], o[2], d];
}

/** The slug's middle from its piece's. */
export const slugAt = (h: Half): V3 => add(h.com, qRotate(h.q, h.own), -h.size);

export interface Blow {
  /** The normal of the blade's plane and the way it runs, world axes. */
  n: V3;
  along: V3;
  through: V3;
}

/** Cuts a slug (or a piece of one) in two. */
export function cutInTwo(rng: Rng, body: { at: V3; q: Quat; size: number; v: V3; seed: number; a?: Plane }, blow: Blow): [Half, Half] {
  const p = planeIn(body.q, body.at, body.size, blow.n, blow.through);
  const make = (side: 1 | -1): Half => {
    const cut = side > 0 ? p : flip(p);
    const other = body.a ?? WHOLE;
    const own = middleOf(cut, other);
    const out: V3 = [blow.n[0] * side, blow.n[1] * side, blow.n[2] * side];
    // It opens toward the viewer: the fresh face, which looks at the other half, turns to the lens.
    const face: V3 = [-out[0], -out[1], -out[2]];
    const open = unit(cross(face, [0, 0, 1]));
    const s = body.size;
    const kick = s * (3.1 + rng() * 1.1);
    return {
      com: add(body.at, qRotate(body.q, own), s),
      own,
      v: [body.v[0] + out[0] * kick + blow.along[0] * s * 1.5, body.v[1] + out[1] * kick + blow.along[1] * s * 1.5 - s * 1.2, body.v[2] + s * (side > 0 ? 0.8 : -0.4)],
      q: body.q,
      w: add([open[0] * (6.4 + rng() * 2), open[1] * (6.4 + rng() * 2), open[2]], blow.along, (rng() - 0.5) * 2),
      size: s,
      a: cut,
      b: other,
      seed: body.seed,
      hot: 1,
      age: 0,
      front: out[1] > 0 ? 1 : 0,
      bounces: 0,
      rest: false,
      life: 1,
      going: false,
    };
  };
  return [make(1), make(-1)];
}

/** The world a half falls through. */
interface Ground {
  /** px/s^2 */
  pull: number;
  /** The top of the letters under this x (css px), Infinity beside them. */
  top: (x: number) => number;
  /** How many may lie on the letters. */
  room: () => boolean;
  /** Told when one hits the letters. */
  knock: (h: Half, speed: number) => void;
}

/** One step of `dt` seconds of the scene's time. */
export function stepHalf(h: Half, dt: number, g: Ground): void {
  h.age += dt;
  h.hot *= Math.exp(-dt * 2.6);
  if (h.going) h.life = Math.max(0, h.life - dt * 4.5);
  if (h.rest) return;
  h.v[1] += g.pull * dt;
  // It drifts to the title's own plane, so that it can fall on it.
  h.v[2] += (-h.com[2] * 9 - h.v[2] * 5) * dt * Math.min(1, h.age * 3);
  const before = h.com[1];
  h.com = add(h.com, h.v, dt);
  h.q = qSpin(h.q, h.w, dt);
  const r = h.size * 0.23;
  const top = g.top(h.com[0]);
  if (h.v[1] <= 0 || h.com[1] + r < top || before + r > top + Math.max(5, h.v[1] * dt)) return;
  h.com[1] = top - r;
  const speed = h.v[1];
  h.bounces++;
  g.knock(h, speed);
  if ((h.bounces > 2 || speed < 130) && g.room()) {
    h.rest = true;
    h.v = [0, 0, 0];
    return;
  }
  h.v = [h.v[0] * 0.72 + Math.sin(h.seed * 40 + h.bounces) * 46, -Math.max(90, speed * 0.42), h.v[2] * 0.5];
  h.w = [h.w[2] * 0.7, h.w[0] * 0.8, (h.v[0] > 0 ? 1 : -1) * (3 + h.seed * 5)];
}

/** One that has come to rest rolls onto its back, the cut face up. */
export function settle(h: Half, dt: number): boolean {
  if (!h.rest || h.age > 90) return false;
  const face = qRotate(h.q, [-h.a[0], -h.a[1], -h.a[2]]);
  const want: V3 = unit([0.18 * Math.sin(h.seed * 30), -0.62, 0.78]);
  const axis = cross(face, want);
  const off = Math.acos(Math.max(-1, Math.min(1, dot(face, want))));
  if (off < 0.02) return false;
  const l = Math.hypot(axis[0], axis[1], axis[2]);
  const turned = qSpin(h.q, l > 1e-3 ? [(axis[0] / l) * off, (axis[1] / l) * off, (axis[2] / l) * off] : [off, 0, 0], 1);
  h.q = qSlerp(h.q, turned, 1 - Math.exp(-dt * 11));
  return true;
}
