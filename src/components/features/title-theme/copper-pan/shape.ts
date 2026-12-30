/** The sizes everything agrees on: the pan's section (the mesh is turned from it, the slices are stopped by it), the ring under it, the slices. 1 = the pan's radius at the rim. Pure. */

/** Flat floor, rounded corner, a wall that leans out. The line runs through the middle of the metal; y 0 is the floor. */
export const FLOOR = 0.8;
export const CORNER = 0.11;
export const LEAN = 0.2;
export const RIM_Y = 0.36;
/** Half the metal's thickness. */
export const METAL = 0.013;
/** The pan's floor stands so high over the worktop, on the iron ring. */
export const STAND = 0.56;
/** What stands under the pan: nothing may lie in it. */
export const RING = { radius: 0.76, top: 0.5 } as const;

const [SIN, COS] = [Math.sin(LEAN), Math.cos(LEAN)];
/** Where the corner ends and the wall begins, and the wall's length. */
export const WALL_R = FLOOR + CORNER * COS;
export const WALL_Y = CORNER * (1 - SIN);
export const WALL_LONG = (RIM_Y - WALL_Y) / COS;
export const RIM_R = WALL_R + WALL_LONG * SIN;

/** The middle line's radius at a height over the floor. */
export function wallRadius(y: number): number {
  if (y >= WALL_Y) return WALL_R + ((y - WALL_Y) * SIN) / COS;
  const up = Math.max(0, y) - CORNER;
  return FLOOR + Math.sqrt(Math.max(0, CORNER * CORNER - up * up));
}

export interface Near {
  /** Distance to the middle line and the way out from it, across (r) and up (y). */
  d: number;
  r: number;
  y: number;
}

/** The nearest spot of the pan's section to a point `rho` from its axis and `y` over its floor. Writes into `out`. */
export function nearest(rho: number, y: number, out: Near): Near {
  let [qr, qy] = [Math.min(rho, FLOOR), 0];
  let best = (rho - qr) ** 2 + y * y;
  if (rho > FLOOR - 0.12) {
    // Along the wall.
    const t = Math.max(0, Math.min(WALL_LONG, (rho - WALL_R) * SIN + (y - WALL_Y) * COS));
    const [wr, wy] = [WALL_R + t * SIN, WALL_Y + t * COS];
    const wall = (rho - wr) ** 2 + (y - wy) ** 2;
    if (wall < best) [best, qr, qy] = [wall, wr, wy];
    // Round the corner.
    const [cr, cy] = [rho - FLOOR, y - CORNER];
    if (cr > 0 && cy < -SIN * Math.hypot(cr, cy)) {
      const l = Math.hypot(cr, cy) || 1e-6;
      const corner = (l - CORNER) ** 2;
      if (corner < best) [best, qr, qy] = [corner, FLOOR + (cr / l) * CORNER, CORNER + (cy / l) * CORNER];
    }
  }
  const d = Math.sqrt(best);
  out.d = d;
  if (d > 1e-6) {
    out.r = (rho - qr) / d;
    out.y = (y - qy) / d;
  } else {
    out.r = 0;
    out.y = 1;
  }
  return out;
}

export type Kind = "courgette" | "aubergine" | "tomato" | "pepper" | "thyme";
export const KINDS: readonly Kind[] = ["courgette", "aubergine", "tomato", "pepper"];

export interface SliceDef {
  kind: Kind;
  /** Radius and half the thickness. */
  r: number;
  h: number;
  /** Which of its kind's four faces lies on either side. */
  faces: readonly [number, number];
}

export const SLICES: readonly SliceDef[] = [
  { kind: "aubergine", r: 0.335, h: 0.04, faces: [0, 1] },
  { kind: "courgette", r: 0.262, h: 0.038, faces: [0, 1] },
  { kind: "tomato", r: 0.292, h: 0.04, faces: [0, 1] },
  { kind: "pepper", r: 0.3, h: 0.042, faces: [0, 1] },
  { kind: "courgette", r: 0.248, h: 0.036, faces: [2, 3] },
  { kind: "aubergine", r: 0.31, h: 0.037, faces: [2, 3] },
  { kind: "tomato", r: 0.27, h: 0.038, faces: [2, 3] },
  { kind: "courgette", r: 0.27, h: 0.04, faces: [1, 2] },
  { kind: "pepper", r: 0.278, h: 0.04, faces: [2, 3] },
  { kind: "aubergine", r: 0.29, h: 0.038, faces: [1, 3] },
  { kind: "courgette", r: 0.24, h: 0.037, faces: [3, 0] },
  { kind: "tomato", r: 0.28, h: 0.041, faces: [3, 1] },
  // A sprig of thyme, flat as it lies: it is moved like a light slice.
  { kind: "thyme", r: 0.2, h: 0.022, faces: [0, 0] },
];
