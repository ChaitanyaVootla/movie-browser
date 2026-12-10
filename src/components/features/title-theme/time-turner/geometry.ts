/**
 * Meshes of the Time-Turner (pure; built once at mount). Every vertex is
 * position (3) + normal (3), in the part's own frame; the shader uses the
 * position itself for the engraving and the sand's cut.
 *
 * Units: the outer ring's outer radius is 1.
 */

import { GLASS_H, glassRadius, sandRadius } from "./hourglass";

export interface Mesh {
  verts: Float32Array;
  index: Uint16Array;
}

const spow = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;

/**
 * A ring round the z axis whose section is a rounded rectangle (superellipse
 * exponent `n`): `halfW` across the band (radial), `halfT` through it (axial).
 * With `major === halfW` it closes into a disc; small, it is a pin or a bead.
 */
export function torus(major: number, halfW: number, halfT: number, n: number, segU: number, segV: number): Mesh {
  const e = 2 / n;
  const cols = segU + 1;
  const rows = segV + 1;
  const verts = new Float32Array(cols * rows * 6);
  let o = 0;
  for (let j = 0; j < rows; j++) {
    const v = -Math.PI + (j / segV) * Math.PI * 2;
    const c = Math.cos(v);
    const s = Math.sin(v);
    const radial = Math.max(0, major + halfW * spow(c, e));
    const z = halfT * spow(s, e);
    // Outward normal of the superellipse section.
    let nr = spow(c, 2 - e) / halfW;
    let nz = spow(s, 2 - e) / halfT;
    const len = Math.hypot(nr, nz) || 1;
    nr /= len;
    nz /= len;
    for (let i = 0; i < cols; i++) {
      const u = (i / segU) * Math.PI * 2;
      const cu = Math.cos(u);
      const su = Math.sin(u);
      verts.set([radial * cu, radial * su, z, nr * cu, nr * su, nz], o);
      o += 6;
    }
  }
  return { verts, index: grid(segU, segV) };
}

/** A surface of revolution round the y axis, radius `r(y)` for y in [y0, y1]. */
export function lathe(r: (y: number) => number, y0: number, y1: number, segRound: number, segY: number): Mesh {
  const cols = segRound + 1;
  const rows = segY + 1;
  const verts = new Float32Array(cols * rows * 6);
  const h = 1e-4;
  let o = 0;
  for (let j = 0; j < rows; j++) {
    // Denser near the neck, where the profile turns fastest.
    const s = j / segY;
    const y = y0 + (y1 - y0) * s;
    const ry = r(y);
    const dr = (r(Math.min(y1, y + h)) - r(Math.max(y0, y - h))) / (2 * h);
    for (let i = 0; i < cols; i++) {
      const a = (i / segRound) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const len = Math.hypot(1, dr);
      verts.set([ry * ca, y, ry * sa, ca / len, -dr / len, sa / len], o);
      o += 6;
    }
  }
  return { verts, index: grid(segRound, segY) };
}

function grid(segU: number, segV: number): Uint16Array {
  const cols = segU + 1;
  const index = new Uint16Array(segU * segV * 6);
  let k = 0;
  for (let j = 0; j < segV; j++)
    for (let i = 0; i < segU; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      index.set([a, c, b, b, c, d], k);
      k += 6;
    }
  return index;
}

/** The parts' dimensions (pendant units). */
/**
 * Proportions after the film prop (Dec 2026 v3): a broad, flat outer band carrying the
 * engraved inscription between raised rims, a narrower rounder inner ring, and an
 * hourglass nearly as long as the inner ring is wide.
 */
export const OUTER = { major: 0.9, halfW: 0.1, halfT: 0.052 } as const;
export const INNER = { major: 0.735, halfW: 0.05, halfT: 0.042 } as const;
/** End caps of the glass (gold discs), at y = +-CAP_Y. */
export const CAP_Y = GLASS_H + 0.03;
export const CAP = { major: 0.12, halfW: 0.12, halfT: 0.028 } as const;
/** The turned collar on each cap that pivots in the inner ring. */
export const KNOB_Y = CAP_Y + 0.05;
export const KNOB = { major: 0.055, halfW: 0.05, halfT: 0.05 } as const;
/** The bail the chain goes through, on top of the outer ring. */
export const BAIL_Y = 1.0 + 0.055;
export const BAIL = { major: 0.062, halfW: 0.017, halfT: 0.017 } as const;

export interface TurnerMeshes {
  outer: Mesh;
  inner: Mesh;
  cap: Mesh;
  knob: Mesh;
  pin: Mesh;
  bail: Mesh;
  glass: Mesh;
  sand: Mesh;
}

export function buildMeshes(): TurnerMeshes {
  return {
    // Squarer section (bevelled band) for the outer ring, rounder for the inner.
    outer: torus(OUTER.major, OUTER.halfW, OUTER.halfT, 7, 160, 28),
    inner: torus(INNER.major, INNER.halfW, INNER.halfT, 3, 128, 18),
    cap: torus(CAP.major, CAP.halfW, CAP.halfT, 5, 40, 16),
    knob: torus(KNOB.major, KNOB.halfW, KNOB.halfT, 2.4, 28, 16),
    // A short cylinder along z (a pivot pin or a bead); placed and turned per use.
    pin: torus(0.018, 0.018, 0.05, 6, 20, 12),
    bail: torus(BAIL.major, BAIL.halfW, BAIL.halfT, 2, 32, 10),
    glass: lathe(glassRadius, -GLASS_H, GLASS_H, 40, 64),
    sand: lathe(sandRadius, -GLASS_H * 0.985, GLASS_H * 0.985, 32, 56),
  };
}
