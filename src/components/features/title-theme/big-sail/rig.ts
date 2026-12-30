/** Everything of the sail as one mesh (pure): cloth, the rope sewn to its edge, the two sheets, the yard, and a straw hat on its rope. */
import { add, CORNER, cross, dot, unit, type Vec3 } from "../kit/mesh/mesh";
import { HOOK, LEAN } from "./hat";
import { ACROSS, BEFORE, DOWN, type Rig, type Sail } from "./sail";

/** Materials: the cloth has its own place (0..1) there. */
export const ROPE = 2;
export const YARD = 3;
export const STRAW = 4;
const AROUND = 7;
const SHEET = 18;
const SPAR = 14;
const HAT_AROUND = 40;
/** The hat from the middle of its crown to the rim: radius, height (shares of the rim's radius). */
const HAT: readonly (readonly [number, number])[] = [[0.001, 0.6], [0.2, 0.605], [0.38, 0.575], [0.49, 0.5], [0.545, 0.38], [0.565, 0.27], [0.575, 0.255], [0.59, 0.1], [0.592, 0.085], [0.66, 0.02], [0.8, -0.005], [0.92, 0.015], [1, 0.055], [0.985, 0.035]];

const EDGE = DOWN + ACROSS + DOWN - 2;
const TUBES = [EDGE, SHEET, SHEET, SPAR, 8] as const;
const CLOTH = ACROSS * DOWN;
export const CORNERS = CLOTH + TUBES.reduce((n, t) => n + t * (AROUND + 1), 0) + HAT.length * (HAT_AROUND + 1);

export function order(): number[] {
  const out: number[] = [];
  const net = (first: number, rows: number, across: number) => {
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < across - 1; i++) {
      const n = first + j * across + i;
      out.push(n, n + 1, n + across, n + 1, n + across + 1, n + across);
    }
  };
  net(0, DOWN, ACROSS);
  let first = CLOTH;
  for (const t of TUBES) {
    net(first, t, AROUND + 1);
    first += t * (AROUND + 1);
  }
  net(first, HAT.length, HAT_AROUND + 1);
  return out;
}

export class Body {
  readonly points = new Float32Array(CORNERS * CORNER);
  private n = 0;

  constructor(private readonly rig: Rig) {}

  private corner(p: Vec3, n: Vec3, a: number, b: number, u: number, v: number, bone = 0) {
    const o = this.n++ * CORNER;
    this.points.set([p[0], p[1], p[2], n[0], n[1], n[2], a, b, u, v, bone], o);
  }

  private tube(path: readonly Vec3[], r: (t: number) => number, material: number, bone = 0) {
    let side: Vec3 = [0, 0, 1];
    let way = 0;
    path.forEach((p, i) => {
      const t = unit(add(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)], -1));
      side = unit(add(side, t, -dot(side, t)));
      const other = cross(t, side);
      if (i) way += Math.hypot(...add(p, path[i - 1], -1));
      const q = i / (path.length - 1);
      for (let m = 0; m <= AROUND; m++) {
        const a = (m / AROUND) * Math.PI * 2;
        const n = add([side[0] * Math.cos(a), side[1] * Math.cos(a), side[2] * Math.cos(a)], other, Math.sin(a));
        this.corner(add(p, n, r(q)), n, material, q, way, m / AROUND, bone);
      }
    });
  }

  /** All of it, for the sail as it is now. */
  build(sail: Sail, time: number): Float32Array<ArrayBuffer> {
    const { rig } = this;
    const { k } = rig;
    this.n = 0;
    for (let j = 0; j < DOWN; j++) for (let i = 0; i < ACROSS; i++) {
      const m = j * ACROSS + i;
      const n: Vec3 = [sail.normal[m * 3], sail.normal[m * 3 + 1], sail.normal[m * 3 + 2]];
      this.corner(sail.knot(i, j), n, i / (ACROSS - 1), j / (DOWN - 1), sail.seen[m * 2], sail.seen[m * 2 + 1]);
    }
    const edge: Vec3[] = [];
    for (let j = 0; j < DOWN; j++) edge.push(sail.knot(0, j));
    for (let i = 1; i < ACROSS; i++) edge.push(sail.knot(i, DOWN - 1));
    for (let j = DOWN - 2; j >= 0; j--) edge.push(sail.knot(ACROSS - 1, j));
    this.tube(edge, () => 2.7 * k, ROPE);
    for (const s of [0, 1] as const) {
      const from = sail.knot(s * (ACROSS - 1), DOWN - 1);
      const above = sail.knot(s * (ACROSS - 1), DOWN - 4);
      const to = rig.cleats[s];
      const free = Math.min(1, Math.max(sail.loose[s], sail.fly * 4));
      const away = unit(add(from, above, -1));
      // What is left on the corner when the rope has parted.
      const long = Math.min(95 * k, 0.55 * Math.hypot(...add(to, from, -1)));
      this.tube(Array.from({ length: SHEET }, (_, i): Vec3 => {
        const t = i / (SHEET - 1);
        const fast = add(from, add(to, from, -1), t);
        // Torn loose it whips behind the corner.
        const whip = Math.sin(time * 19 - t * 9) * 15 * k * t;
        const wild: Vec3 = [from[0] + away[0] * t * long + whip, from[1] + away[1] * t * long + 18 * k * t * t, from[2] + away[2] * t * long * 0.7 + whip * 0.6];
        return [fast[0] + (wild[0] - fast[0]) * free, fast[1] + 5 * k * Math.sin(Math.PI * t) + (wild[1] - fast[1]) * free, fast[2] + (wild[2] - fast[2]) * free];
      }), () => 2.3 * k, ROPE);
    }
    const { yard, hat } = rig;
    this.tube(Array.from({ length: SPAR }, (_, i): Vec3 => {
      const t = i / (SPAR - 1);
      return [yard.left + (yard.right - yard.left) * t, yard.y + (t - 0.5) * 3 * k, BEFORE - 2];
    }), (t) => (6.2 + 3.4 * Math.sin(Math.PI * t) ** 0.6) * k, YARD);
    this.tube(Array.from({ length: 8 }, (_, i): Vec3 => [hat.x, hat.y + (hat.rope * i) / 7, BEFORE + HOOK * k]), () => 1.7 * k, ROPE, 1);
    this.hat();
    return this.points;
  }

  private hat() {
    const { hat, k } = this.rig;
    const [c, s] = [Math.cos(LEAN), Math.sin(LEAN)];
    // Hung up by its rim, the crown towards us.
    const place = (i: number, a: number): Vec3 => {
      const [r, z] = HAT[Math.max(0, Math.min(HAT.length - 1, i))];
      const rim = Math.max(0, r - 0.6) / 0.4;
      const [x, y] = [r * Math.cos(a) * (1 + 0.03 * rim), r * Math.sin(a) + 0.97];
      const h = z + rim * rim * (0.05 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 5));
      return [hat.x + x * hat.r, hat.y + hat.rope + (y * c + h * s) * hat.r, BEFORE + HOOK * k + (h * c - y * s * 0.5) * hat.r];
    };
    for (let i = 0; i < HAT.length; i++) for (let m = 0; m <= HAT_AROUND; m++) {
      const a = (m / HAT_AROUND) * Math.PI * 2;
      const out = add(place(i + 1, a), place(i - 1, a), -1);
      const round = add(place(i, a + 0.05), place(i, a - 0.05), -1);
      this.corner(place(i, a), unit(cross(out, round)), STRAW, i / (HAT.length - 1), HAT[i][0], a, 2);
    }
  }
}
