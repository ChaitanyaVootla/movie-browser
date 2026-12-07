/**
 * Pre-integrated light paths around a Schwarzschild black hole.
 *
 * Every light ray in Schwarzschild space-time stays in one plane through the
 * hole, and inside that plane its path is fixed by one number, the impact
 * parameter b. With u = 1/r (units: Schwarzschild radius rs = 1, so M = 1/2)
 * the orbit obeys the Binet equation
 *
 *     d²u/dφ² = -u + (3/2) u²
 *
 * (e.g. Misner, Thorne & Wheeler §25.6; the same reduction R. Antonelli uses in
 * "Starless", and that James, von Tunzelmann, Franklin & Thorne describe for
 * the non-spinning limit in CQG 32 065001, 2015). So instead of marching rays
 * per pixel, we integrate u(φ) ONCE for a fan of b values, all leaving a camera
 * at r0, and store the result in a texture. The shader then only needs the
 * angles where a ray's plane meets the disk plane and reads r there: exact
 * lensing (every image order the table spans) for a few texture reads a pixel.
 *
 * Written from the equations above; no code adapted from other sources.
 */

/** Critical impact parameter (photon sphere at r = 1.5): 3√3/2 in units of rs. */
export const B_CRIT = (3 * Math.sqrt(3)) / 2;

export interface TableSpec {
  /** Camera distance from the hole, in rs. */
  r0: number;
  /** Largest impact parameter the screen can ask for, in rs. */
  bMax: number;
  /** Samples along φ. */
  nPhi: number;
  /** Samples along b (non-uniform, dense near B_CRIT). */
  nB: number;
  /** φ range covered, radians. Rays that wind longer are cut off. */
  phiMax: number;
}

export interface GeodesicTables {
  spec: TableSpec;
  /** u(φ, b): row-major, nB rows of nPhi. ≥ 1 = fell in, ≤ 0 = escaped. */
  u: Float32Array;
  /**
   * Bending of each escaping ray: φ_esc - (π - α), where φ_esc is the orbit
   * angle at which it reaches infinity and α its launch angle off the inward
   * radial. Stored as a small number so half-float keeps it sub-pixel precise
   * (φ_esc itself, ~π, would quantise to ~2px). DEFLECTION_CAPTURED if it falls in.
   */
  deflection: Float32Array;
}

/** Captured / escaped markers written past the end of a ray's life. */
export const U_CAPTURED = 1.25;
export const U_ESCAPED = -0.25;
export const DEFLECTION_CAPTURED = -10;

/**
 * Row coordinate s ∈ [0,1] for an impact parameter. Quadratic on both sides of
 * B_CRIT, so rows crowd toward the photon sphere where u(φ) changes fastest.
 * The shader has the same function (keep them in sync).
 */
export function bToS(b: number, bMax: number): number {
  if (b < B_CRIT) return 0.5 - 0.5 * Math.sqrt(Math.max(0, 1 - b / B_CRIT));
  return 0.5 + 0.5 * Math.sqrt(Math.min(1, (b - B_CRIT) / (bMax - B_CRIT)));
}

export function sToB(s: number, bMax: number): number {
  if (s < 0.5) {
    const t = 1 - 2 * s;
    return B_CRIT * (1 - t * t);
  }
  const t = 2 * s - 1;
  return B_CRIT + (bMax - B_CRIT) * t * t;
}

/** Integrates one ray with fixed-step RK4. Writes nPhi samples into `out`. */
function traceRay(b: number, spec: TableSpec, out: Float32Array, offset: number): number {
  const { r0, nPhi, phiMax } = spec;
  const dPhi = phiMax / (nPhi - 1);
  const SUB = 4;
  const h = dPhi / SUB;

  let u = 1 / r0;
  // Inward ray: (du/dφ)² = 1/b² - u² (1 - u).
  const w2 = 1 / Math.max(b * b, 1e-8) - u * u * (1 - u);
  let w = Math.sqrt(Math.max(0, w2));
  let phiEscape = -1;
  let state: "alive" | "captured" | "escaped" = "alive";

  const acc = (x: number) => -x + 1.5 * x * x;

  for (let j = 0; j < nPhi; j++) {
    if (state === "captured") {
      out[offset + j] = U_CAPTURED;
      continue;
    }
    if (state === "escaped") {
      out[offset + j] = U_ESCAPED;
      continue;
    }
    out[offset + j] = u;
    for (let k = 0; k < SUB; k++) {
      const k1u = w;
      const k1w = acc(u);
      const k2u = w + 0.5 * h * k1w;
      const k2w = acc(u + 0.5 * h * k1u);
      const k3u = w + 0.5 * h * k2w;
      const k3w = acc(u + 0.5 * h * k2u);
      const k4u = w + h * k3w;
      const k4w = acc(u + h * k3u);
      const nu = u + (h / 6) * (k1u + 2 * k2u + 2 * k3u + k4u);
      const nw = w + (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w);
      if (nu >= 1) {
        state = "captured";
        u = nu;
        break;
      }
      if (nu <= 0) {
        // Linear zero crossing inside this sub-step: the escape angle.
        phiEscape = j * dPhi + k * h + h * (u / (u - nu));
        state = "escaped";
        u = nu;
        break;
      }
      u = nu;
      w = nw;
    }
  }
  if (state === "alive") phiEscape = phiMax; // still winding at the table's end
  return phiEscape;
}

let cache: { key: string; tables: GeodesicTables } | null = null;

/** Builds (or returns the cached) tables. ~25ms in V8 for 1024×512. */
export function buildGeodesicTables(spec: TableSpec): GeodesicTables {
  const key = `${spec.r0}|${spec.bMax}|${spec.nPhi}|${spec.nB}|${spec.phiMax}`;
  if (cache?.key === key) return cache.tables;
  const u = new Float32Array(spec.nPhi * spec.nB);
  const deflection = new Float32Array(spec.nB);
  const lapse = 1 / Math.sqrt(1 - 1 / spec.r0);
  for (let i = 0; i < spec.nB; i++) {
    const s = i / (spec.nB - 1);
    const b = Math.max(sToB(s, spec.bMax), 1e-3);
    const phiEscape = traceRay(b, spec, u, i * spec.nPhi);
    const alpha = Math.asin(Math.min(1, b / (spec.r0 * lapse)));
    deflection[i] = phiEscape < 0 ? DEFLECTION_CAPTURED : phiEscape - (Math.PI - alpha);
  }
  const tables = { spec, u, deflection };
  cache = { key, tables };
  return tables;
}
