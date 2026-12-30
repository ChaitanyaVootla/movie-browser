/** The roofs he hears (pure): the eye at 0, x to the right, y up, z away; at z = 1 stands the title. */

export interface Box {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  top: number;
}

const box = (x0: number, x1: number, z0: number, z1: number, top: number): Box => ({ x0, x1, z0, z1, top });

/** Own houses: nobody's street. The first has the fire escape on its side, the third carries the tank. */
export const BOXES: readonly Box[] = [
  box(-3.4, -1.72, 2.05, 3.1, 0.6), box(-1.52, -0.8, 3.0, 3.9, 0.78), box(-0.74, -0.2, 2.45, 3.2, -0.04),
  box(-3.2, -0.34, 1.22, 1.95, -0.42), box(-0.22, 0.6, 1.62, 2.4, -0.36), box(-2.45, -1.62, 4.6, 5.5, 1.55),
  box(-0.98, -0.42, 5.4, 6.3, 1.62), box(0.06, 0.8, 4.2, 5.2, 0.72), box(-4.9, -3.7, 6.2, 7.2, 1.5),
  box(-3.3, -2.7, 7.6, 8.6, 2.75), box(-0.3, 0.3, 8.4, 9.2, 2.1), box(-2.2, -1.3, 9.4, 10.2, 2.0),
];

/** A water tank on legs, as they stand on every second roof there; this one is ours. */
export const TANK = { x: -0.47, z: 2.75, r: 0.175, y0: 0.14, y1: 0.5, top: 0.64 };

type P3 = readonly [number, number, number];
const leg = (sx: number, sz: number): [P3, P3] => [[TANK.x + sx * 0.14, -0.04, TANK.z + sz * 0.14], [TANK.x + sx * 0.11, TANK.y0, TANK.z + sz * 0.11]];

/** Thin things: legs and braces, masts, wires from roof to roof. */
export const WIRES: readonly [P3, P3][] = [
  leg(-1, -1), leg(1, -1), leg(-1, 1), leg(1, 1),
  [[TANK.x - 0.14, -0.04, TANK.z - 0.14], [TANK.x + 0.11, TANK.y0, TANK.z - 0.11]], [[TANK.x + 0.14, -0.04, TANK.z - 0.14], [TANK.x - 0.11, TANK.y0, TANK.z - 0.11]],
  [[-1.95, 0.6, 2.3], [-1.95, 0.9, 2.3]], [[-2.04, 0.8, 2.3], [-1.86, 0.8, 2.3]], [[-2.01, 0.86, 2.3], [-1.89, 0.86, 2.3]],
  [[-1.2, 0.78, 3.2], [-1.2, 1.14, 3.2]], [[-1.74, 0.56, 2.2], [-0.82, 0.72, 3.1]], [[-0.82, 0.7, 3.1], [-0.47, 0.64, 2.75]],
];

/** The rings of the still, as shares of its width: the first at t = 1, one more for each whole step. */
export const RING = { x: 0.4, y: 0.2778, a: 0.13, b: 0.0525, c: 0.0175 };
export const ringAt = (t: number) => RING.a + RING.b * t + RING.c * t * t;

/** What the ray of sight through a point of the plane z = 1 meets; far away, the last house. */
export function pick(dx: number, dy: number, far = 6): P3 {
  let z = far;
  for (const b of BOXES) {
    const near = [b.x0 / dx, b.x1 / dx].sort((m, n) => m - n);
    const up = dy > 0 ? [-1e9, b.top / dy] : [b.top / dy, 1e9];
    const from = Math.max(near[0], b.z0, up[0]);
    if (from < Math.min(near[1], b.z1, up[1]) && from > 0.2 && from < z) z = from;
  }
  return [dx * z, dy * z, z];
}
