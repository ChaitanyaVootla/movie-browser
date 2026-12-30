/** Each letter as a stiff board on springs: it leans with the chain, jumps when it goes, and stands still again. Pure. */
import { stepSpring, type Spring } from "../kit";
import type { Layout, LetterRest } from "./layout";
import type { V } from "./view";

export interface Body {
  rest: LetterRest;
  /** Offsets, px, and turns about z, y and x, rad. */
  x: Spring;
  y: Spring;
  z: Spring;
  rz: Spring;
  ry: Spring;
  rx: Spring;
  /** Turns about this point (layer px): the middle of its foot. */
  cx: number;
  cy: number;
  /** A jump that waits: seconds left, how hard. */
  due: number;
  jump: number;
}
const rest = (): Spring => ({ x: 0, v: 0 });

export const createBodies = (l: Layout): Body[] =>
  l.letters.map((r) => ({ rest: r, x: rest(), y: rest(), z: rest(), rz: rest(), ry: rest(), rx: rest(), cx: r.rect.left + r.rect.width / 2, cy: r.rect.top + r.rect.height, due: -1, jump: 0 }));

/** Where the point p of the upright title is now, carried by this letter. */
export function carried(b: Body, p: V): V {
  const [dx, dy, dz] = [p.x - b.cx, p.y - b.cy, p.z];
  const [cz, sz, cy, sy, cx, sx] = [Math.cos(b.rz.x), Math.sin(b.rz.x), Math.cos(b.ry.x), Math.sin(b.ry.x), Math.cos(b.rx.x), Math.sin(b.rx.x)];
  const [y1, z1] = [dy * cx - dz * sx, dy * sx + dz * cx];
  const [x2, z2] = [dx * cy + z1 * sy, -dx * sy + z1 * cy];
  return { x: b.cx + b.x.x + x2 * cz - y1 * sz, y: b.cy + b.y.x + x2 * sz + y1 * cz, z: b.z.x + z2 };
}

/** The pull on the title: how hard (0..1), which way, and which letter in the chain's order takes most of it. */
export interface Pull {
  strain: number;
  x: number;
  y: number;
  at: number;
}

/** Not a spring of it moves or is stretched. */
const asleep = ({ x, y, z, rz, ry, rx }: Body): boolean => !(x.x || y.x || z.x || rz.x || ry.x || rx.x || x.v || y.v || z.v || rz.v || ry.v || rx.v);

/** Steps every letter. `bound`: held by the chain (stiff, heavy); else free (they ring). Returns true while one still moves. */
export function stepBodies(bodies: Body[], pull: Pull, height: number, bound: boolean, dt: number, shiver: (i: number) => number): boolean {
  let moving = false;
  const [hz, zeta] = bound ? [5, 0.62] : [2.7, 0.27];
  bodies.forEach((b, i) => {
    if (b.due < 0 && pull.strain === 0 && asleep(b)) return;
    if (b.due >= 0) {
      b.due -= dt;
      moving = true;
      if (b.due < 0) {
        const s = b.jump * height;
        const k = b.rest.box.tall ? 1 : 0.55;
        const turn = Math.sin(i * 2.4 + 0.8);
        b.y.v -= s * 3.3 * k * (0.8 + 0.3 * Math.abs(turn));
        b.z.v += s * 2.6 * k;
        b.rz.v += turn * b.jump * 3.1 * k;
        b.ry.v += Math.cos(i * 1.7) * b.jump * 5.5 * k;
        b.rx.v -= b.jump * 2.6 * k;
      }
    }
    const w = b.rest.order < 0 ? 0.1 : Math.pow(0.64, Math.abs(b.rest.order - pull.at));
    const f = pull.strain * w;
    const j = f > 0.02 ? shiver(i) * f : 0;
    const to = [pull.x * f * height * 0.13 + j * 1.6, Math.min(0.2, pull.y) * f * height * 0.06 + j, f * height * 0.12, pull.x * f * 0.2, pull.x * f * 0.5, -f * 0.2];
    [b.x, b.y, b.z, b.rz, b.ry, b.rx].forEach((s, k) => {
      stepSpring(s, to[k], dt, k === 1 && !bound ? hz * 1.15 : hz, zeta);
      const small = k < 3 ? 0.12 : 0.0009;
      if (Math.abs(s.x - to[k]) > small || Math.abs(s.v) > small * 12) moving = true;
      else if (to[k] === 0) s.x = s.v = 0;
    });
  });
  return moving;
}

/** Whether a letter is off its place enough to be seen. */
export const astir = (b: Body): boolean => Math.abs(b.x.x) + Math.abs(b.y.x) + Math.abs(b.z.x) > 0.1 || Math.abs(b.rz.x) + Math.abs(b.ry.x) + Math.abs(b.rx.x) > 0.0008;
