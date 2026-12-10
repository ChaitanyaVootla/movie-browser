/**
 * The compass box in 3D, projected orthographically: a square box lying on a
 * chart, seen from above at `tilt` and turned by `yaw` on the chart. Every
 * flat part (the walls, the dial, the needle, the lid) is a plane, so each is
 * drawn flat and placed with one 2D affine matrix: the painter draws through
 * these matrices once, and per frame only the needle's and the lid's matrices
 * change (CSS transforms, so the compositor does the work). Pure.
 *
 * Box space: x to the box's right, y toward its front (the viewer), z up off
 * the chart; the origin is the middle of the box's footprint on the chart.
 * Screen space: CSS px from the same point (x right, y down).
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** A 2D affine map, CSS `matrix(a, b, c, d, e, f)`: (x, y) -> (a x + c y + e, b x + d y + f). */
export interface Affine {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

export interface CompassGeometry {
  /** Box width = depth, CSS px. */
  W: number;
  D: number;
  /** Box height (chart to rim). */
  H: number;
  /** Wall thickness. */
  wall: number;
  /** Height of the dial's face above the chart. */
  dialZ: number;
  /** Dial radius and its centre (box space, on the dial plane). */
  dialR: number;
  dialY: number;
  /** Lid thickness. */
  lidT: number;
  /** Lid angle when open (radians from shut). */
  lidOpen: number;
  /** View: elevation tilt of the chart away from the screen, and the box's turn on the chart. */
  tilt: number;
  yaw: number;
}

/** The box for a given width. Tilt ~29 degrees (seen from above, slightly tilted). */
export function compassGeometry(W: number): CompassGeometry {
  const H = W * 0.25;
  return {
    W,
    D: W,
    H,
    wall: W * 0.085,
    dialZ: H * 0.42,
    dialR: W * 0.335,
    dialY: W * 0.01,
    lidT: W * 0.075,
    lidOpen: 1.78,
    tilt: 0.5,
    yaw: 0.21,
  };
}

/** Box space -> screen (orthographic). */
export function project(g: CompassGeometry, p: Vec3): { x: number; y: number } {
  const cy = Math.cos(g.yaw);
  const sy = Math.sin(g.yaw);
  const xr = p.x * cy - p.y * sy;
  const yr = p.x * sy + p.y * cy;
  return { x: xr, y: yr * Math.cos(g.tilt) - p.z * Math.sin(g.tilt) };
}

/** Screen image of a box-space direction (no translation). */
export function projectDir(g: CompassGeometry, v: Vec3): { x: number; y: number } {
  return project(g, v);
}

/** The affine that maps a flat face's (u, v) to the screen: origin + u*U + v*V (box space). */
export function faceAffine(g: CompassGeometry, origin: Vec3, U: Vec3, V: Vec3): Affine {
  const o = project(g, origin);
  const u = projectDir(g, U);
  const v = projectDir(g, V);
  return { a: u.x, b: u.y, c: v.x, d: v.y, e: o.x, f: o.y };
}

/** True when a face with this outward normal (box space) faces the viewer. */
export function facesViewer(g: CompassGeometry, n: Vec3): boolean {
  const cy = Math.cos(g.yaw);
  const sy = Math.sin(g.yaw);
  const ny = n.x * sy + n.y * cy;
  return ny * Math.sin(g.tilt) + n.z * Math.cos(g.tilt) > 1e-6;
}

/** Where the needle's pivot is on screen. */
export function pivotScreen(g: CompassGeometry): { x: number; y: number } {
  return project(g, { x: 0, y: g.dialY, z: g.dialZ + g.W * 0.012 });
}

/**
 * The needle's matrix: the sprite points along +x with its pivot at (px, py)
 * in sprite px; `angle` is its heading in the dial's plane, measured in the
 * box's view (0 = screen right after the yaw is undone, see `screenAngle`).
 */
export function needleAffine(g: CompassGeometry, angle: number, px: number, py: number, offset = { x: 0, y: 0 }): Affine {
  // `angle` is a plane angle in the chart's frame (already including the yaw).
  const ct = Math.cos(g.tilt);
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const a = ca;
  const b = sa * ct;
  const c = -sa;
  const d = ca * ct;
  const p = pivotScreen(g);
  return { a, b, c, d, e: p.x + offset.x - (a * px + c * py), f: p.y + offset.y - (b * px + d * py) };
}

/**
 * The lid's two faces at angle `phi` (0 = shut, `lidOpen` = lying back). The
 * sprite is W x D px, its v = 0 edge on the hinge (the box's back edge). The
 * outside face sits one lid-thickness out along the lid's normal.
 */
export function lidAffine(g: CompassGeometry, phi: number, face: "inside" | "outside"): Affine {
  const cp = Math.cos(phi);
  const sp = Math.sin(phi);
  const t = face === "outside" ? g.lidT : 0;
  const origin: Vec3 = { x: -g.W / 2, y: -g.D / 2 - t * sp, z: g.H + t * cp };
  return faceAffine(g, origin, { x: 1, y: 0, z: 0 }, { x: 0, y: cp, z: sp });
}

/** Which face of the lid the viewer sees at `phi`. */
export function lidFace(g: CompassGeometry, phi: number): "inside" | "outside" {
  return Math.cos(phi + g.tilt) > 0 ? "outside" : "inside";
}

export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Screen bounds of the box with its lid open, relative to the footprint centre (no shadow or cord). */
export function compassBounds(g: CompassGeometry, phi = g.lidOpen): Bounds {
  const pts: { x: number; y: number }[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const z of [0, g.H]) pts.push(project(g, { x: (sx * g.W) / 2, y: (sy * g.D) / 2, z }));
  const L = lidAffine(g, phi, "inside");
  for (const u of [0, g.W]) for (const v of [0, g.D]) pts.push({ x: L.a * u + L.c * v + L.e, y: L.b * u + L.d * v + L.f });
  return {
    left: Math.min(...pts.map((p) => p.x)),
    top: Math.min(...pts.map((p) => p.y)),
    right: Math.max(...pts.map((p) => p.x)),
    bottom: Math.max(...pts.map((p) => p.y)),
  };
}

/** Applies an affine to a point. */
export function apply(m: Affine, x: number, y: number): { x: number; y: number } {
  return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f };
}

export function cssMatrix(m: Affine, dx = 0, dy = 0): string {
  const f = (n: number) => (Math.abs(n) < 1e-9 ? "0" : n.toFixed(4));
  return `matrix(${f(m.a)}, ${f(m.b)}, ${f(m.c)}, ${f(m.d)}, ${(m.e + dx).toFixed(2)}, ${(m.f + dy).toFixed(2)})`;
}

/**
 * The lid's two visible edges (its thickness): the free edge, and the side
 * that faces the viewer. Sprites are W x lidT and D x lidT px; v runs out
 * along the lid's normal.
 */
export function lidEdgeAffines(g: CompassGeometry, phi: number): { front: Affine; side: Affine; frontVisible: boolean; sideVisible: boolean } {
  const cp = Math.cos(phi);
  const sp = Math.sin(phi);
  const along: Vec3 = { x: 0, y: cp, z: sp };
  const out: Vec3 = { x: 0, y: -sp, z: cp };
  const sx = Math.sin(g.yaw) >= 0 ? 1 : -1;
  const front = faceAffine(g, { x: -g.W / 2, y: -g.D / 2 + g.D * cp, z: g.H + g.D * sp }, { x: 1, y: 0, z: 0 }, out);
  const side = faceAffine(g, { x: (sx * g.W) / 2, y: -g.D / 2, z: g.H }, along, out);
  return { front, side, frontVisible: facesViewer(g, along), sideVisible: facesViewer(g, { x: sx, y: 0, z: 0 }) };
}
