/**
 * The Snitch as a 3D object: its orientation, the engraved lines on its sphere,
 * and where its wings point. Pure math, no canvas: `draw.ts` turns the
 * projected results into strokes and sprites.
 *
 * Axes: x right, y up, z toward the viewer (screen y is -y). The Snitch's own
 * frame is the same at rest: it faces the viewer, the seam is its equator and
 * the wings leave from its left and right sides.
 */

export type Vec3 = readonly [number, number, number];
/** Row-major 3x3. */
export type Mat3 = readonly [number, number, number, number, number, number, number, number, number];

export interface Orientation {
  /** Turn about the vertical axis (radians): the Snitch's slow spin plus its heading. */
  yaw: number;
  /** Nose down (+) / up (-) about the x axis. */
  pitch: number;
  /** Bank in the screen plane: + tilts its top to the right. */
  roll: number;
}

/** R = Rz(-roll) . Ry(yaw) . Rx(pitch): pitch first, then yaw, then the bank. */
export function rotation({ yaw, pitch, roll }: Orientation): Mat3 {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cr = Math.cos(-roll);
  const sr = Math.sin(-roll);
  // Ry . Rx
  const a = [cy, sy * sp, sy * cp, 0, cp, -sp, -sy, cy * sp, cy * cp];
  // Rz . (Ry . Rx)
  return [
    cr * a[0] - sr * a[3],
    cr * a[1] - sr * a[4],
    cr * a[2] - sr * a[5],
    sr * a[0] + cr * a[3],
    sr * a[1] + cr * a[4],
    sr * a[2] + cr * a[5],
    a[6],
    a[7],
    a[8],
  ];
}

export function apply(m: Mat3, v: Vec3): [number, number, number] {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

export function normalize(v: Vec3): [number, number, number] {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function onSphere(lat: number, lon: number): [number, number, number] {
  const c = Math.cos(lat);
  return [c * Math.sin(lon), Math.sin(lat), c * Math.cos(lon)];
}

/**
 * The engraving: polylines on the unit sphere, flattened into one array of
 * points (x, y, z triples) and a list of [start, end) point ranges. A double
 * seam at the equator (where the Snitch opens), a ring near each pole, a
 * scrolling vine above and below the seam, and small spiral flourishes on the
 * vines, roughly the filigree of the film's prop.
 */
export interface Engraving {
  points: Float32Array;
  lines: readonly (readonly [number, number])[];
}

export function buildEngraving(): Engraving {
  const pts: number[] = [];
  const lines: [number, number][] = [];
  const line = (count: number, at: (t: number) => [number, number, number]) => {
    const start = pts.length / 3;
    for (let i = 0; i <= count; i++) pts.push(...at(i / count));
    lines.push([start, pts.length / 3]);
  };
  const TAU = Math.PI * 2;
  // The seam, doubled, and the polar rings.
  line(72, (t) => onSphere(0.035, t * TAU));
  line(72, (t) => onSphere(-0.035, t * TAU));
  line(40, (t) => onSphere(1.08, t * TAU));
  line(40, (t) => onSphere(-1.08, t * TAU));
  // Vines: a wave of three crests above the seam, its mirror (offset) below.
  line(96, (t) => onSphere(0.5 + 0.2 * Math.sin(3 * t * TAU), t * TAU));
  line(96, (t) => onSphere(-0.5 - 0.2 * Math.sin(3 * t * TAU + Math.PI / 3), t * TAU));
  // A spiral curling off each crest of each vine.
  for (let k = 0; k < 3; k++) {
    for (const side of [1, -1] as const) {
      const lon0 = ((k + (side > 0 ? 0.25 : 0.42)) / 3) * TAU;
      const lat0 = side * 0.66;
      line(28, (t) => {
        const a = t * Math.PI * 3.4 + k;
        const rad = 0.17 * (1 - t * 0.85);
        return onSphere(lat0 + rad * Math.sin(a) * side, lon0 + (rad * Math.cos(a)) / Math.cos(lat0));
      });
    }
  }
  return { points: Float32Array.from(pts), lines };
}

/** A segment of the engraving as seen this frame, in units of the body radius. */
export interface ProjectedEngraving {
  /** Screen x, y per point (y down), and the point's depth (z, toward the viewer). */
  xy: Float32Array;
  z: Float32Array;
  /** Per point: how much the groove there catches the key light (0..1). */
  glint: Float32Array;
}

export function createProjection(e: Engraving): ProjectedEngraving {
  const n = e.points.length / 3;
  return { xy: new Float32Array(n * 2), z: new Float32Array(n), glint: new Float32Array(n) };
}

/**
 * Rotates and projects every engraving point (orthographic). `half` is the
 * world half-vector between the key light and the viewer: a groove on a part
 * of the sphere whose normal points along it flashes.
 */
export function projectEngraving(e: Engraving, m: Mat3, half: Vec3, out: ProjectedEngraving): void {
  const p = e.points;
  for (let i = 0, j = 0; j < p.length; i++, j += 3) {
    const x = m[0] * p[j] + m[1] * p[j + 1] + m[2] * p[j + 2];
    const y = m[3] * p[j] + m[4] * p[j + 1] + m[5] * p[j + 2];
    const z = m[6] * p[j] + m[7] * p[j + 1] + m[8] * p[j + 2];
    out.xy[i * 2] = x;
    out.xy[i * 2 + 1] = -y;
    out.z[i] = z;
    const d = x * half[0] + y * half[1] + z * half[2];
    // Grooves are not mirrors: a wide, soft lobe that still runs ahead of the
    // main highlight, so lines light up as they turn into it.
    out.glint[i] = d > 0.55 ? Math.pow((d - 0.55) / 0.45, 1.6) : 0;
  }
}

/**
 * One wing's span and chord directions in world space, both unit vectors.
 * `side` 1 = the Snitch's right wing. `beat` lifts the span (radians, 0 =
 * level), `sweep` folds it back away from the viewer, `fold` (0..1) lays it
 * back against the body (the catch; draw.ts also shortens it, so it tucks in).
 */
export function wingFrame(m: Mat3, side: 1 | -1, beat: number, sweep: number, fold: number) {
  const b = beat * (1 - fold) + -0.3 * fold;
  const s = sweep * (1 - fold) + 1.05 * fold;
  const span = normalize([side * Math.cos(b) * Math.cos(s), Math.sin(b), -Math.cos(b) * Math.sin(s)]);
  // The chord: "down" made perpendicular to the span, so the wing's flat side
  // faces the viewer at rest and turns edge-on as it beats or sweeps.
  const dot = -span[1];
  const chord = normalize([0 - dot * span[0], -1 - dot * span[1], 0 - dot * span[2]]);
  return { root: apply(m, [side * 0.9, 0.06, -0.12]), span: apply(m, span), chord: apply(m, chord) };
}
