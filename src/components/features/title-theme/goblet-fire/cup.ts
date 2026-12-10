/**
 * The Goblet itself, drawn once into two small maps the shader lights every
 * frame: albedo (old, dark, rough-hewn wood with carved flutes, incised bands
 * and wear) and a surface normal. Our own shape: a heavy carved goblet, wide
 * at the lip, a rounded bowl, a collar, a short stem with a knot, a broad foot.
 *
 * The cup is a surface of revolution seen a little from above: a radius
 * profile r(v) gives the body, an ellipse gives the lip. Its outline is
 * roughened with value noise (hewn, chipped) and differs left to right.
 * Pure: returns byte arrays (row 0 = top).
 */

import { valueNoise } from "../joker-card/burn";

export interface CupMaps {
  w: number;
  h: number;
  /** RGB albedo, A coverage. */
  albedo: Uint8Array;
  /** RGB = normal * 0.5 + 0.5 (x right, y up, z toward the viewer), A = kind. */
  normal: Uint8Array;
  /** The lip ellipse's centre row and its half-height, px. */
  rimY: number;
  rimRy: number;
}

/** The kind byte in the normal map's alpha. */
export const KIND = { none: 0, cavity: 120, rim: 190, body: 255 } as const;

/** The lip ellipse's half-height, as a share of the lip's half-width (the view from a little above). */
const RIM_TILT = 0.22;
/** The rim's thickness, as a share of the lip's half-width. */
const RIM_WALL = 0.13;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const bump = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));

/** The radius at v (0 = rim, 1 = the bottom of the foot), a share of the lip's half-width. */
export function cupProfile(v: number): number {
  if (v < 0) return 1;
  // Bowl: from the lip, rounding in to the collar.
  const s = clamp((v - 0.05) / 0.45, 0, 1);
  const bowl = 0.3 + 0.7 * Math.pow(Math.cos((s * Math.PI) / 2), 0.85);
  const lip = 1 + 0.025 * bump(v, 0.025, 0.02);
  // Stem with a knot; the foot flaring out to a thick base.
  const stem = 0.155 + 0.085 * bump(v, 0.68, 0.045) + 0.2 * bump(v, 0.53, 0.025);
  const fs = clamp((v - 0.79) / 0.17, 0, 1);
  const foot = v > 0.965 ? 0.8 : 0.17 + 0.6 * Math.pow(fs, 0.65);
  if (v < 0.05) return lip;
  if (v < 0.5) return bowl;
  if (v < 0.56) return Math.max(bowl * (1 - smooth(0.5, 0.56, v)), 0.36 - 1.6 * Math.abs(v - 0.53));
  if (v < 0.79) return stem;
  return Math.max(stem * (1 - smooth(0.79, 0.84, v)), foot);
}

/**
 * Builds the maps for a cup `w` px wide at the lip and `bodyH` px from the
 * rim's centre to the bottom of its foot. The map is taller by the lip's half
 * ellipse above the rim line.
 */
export function buildCup(w: number, bodyH: number, seed: number): CupMaps {
  const R = w / 2;
  const rimRy = Math.max(2, R * RIM_TILT);
  const rimY = Math.ceil(rimRy + 1);
  const h = Math.ceil(rimY + bodyH);
  const albedo = new Uint8Array(w * h * 4);
  const normal = new Uint8Array(w * h * 4);
  const cx = w / 2;

  // Per-row radius, rough and different on each side, and its slope.
  const rows = h;
  const rl = new Float32Array(rows);
  const rr = new Float32Array(rows);
  for (let y = 0; y < rows; y++) {
    const v = (y + 0.5 - rimY) / bodyH;
    const base = cupProfile(v);
    const hewn = 0.045 * (v < 0.5 ? 1 : 0.6);
    rl[y] = R * base * (1 + (valueNoise(v * 14, 0.5, seed) - 0.5) * hewn);
    rr[y] = R * base * (1 + (valueNoise(v * 14, 7.5, seed) - 0.5) * hewn);
  }
  const slope = (y: number) => {
    const a = Math.max(0, y - 2);
    const b = Math.min(rows - 1, y + 2);
    return ((rl[b] + rr[b]) / 2 - (rl[a] + rr[a]) / 2) / Math.max(1, b - a);
  };

  // The lip's chipped edge: the ellipse's radius varies round it.
  const lipR = (ang: number) => 1 - 0.035 * Math.max(0, valueNoise(ang * 3.2 + 10, 2.5, seed) - 0.35) * 2.2;

  /** What is at (x, y): kind, normal and the carved detail's albedo factor. */
  const sample = (x: number, y: number): { kind: number; nx: number; ny: number; nz: number; v: number; th: number } | null => {
    const dx = x - cx;
    const ey = (y - rimY) / rimRy;
    const ex = dx / R;
    const ang = Math.atan2(ey, ex);
    const er = Math.hypot(ex, ey);
    const lr = lipR(ang);
    if (er <= lr * (1 - RIM_WALL)) return { kind: KIND.cavity, nx: 0, ny: 1, nz: 0, v: 0, th: 0 };
    if (er <= lr) {
      // The rim's top: facing up, rounded off toward its outer edge.
      const k = (er - lr * (1 - RIM_WALL)) / (lr * RIM_WALL);
      const out = Math.max(0, k - 0.45) * 1.4;
      const nx = Math.cos(ang) * out;
      const nz = Math.sin(ang) * out * 0.8;
      const ny = Math.sqrt(Math.max(0.05, 1 - nx * nx - nz * nz));
      return { kind: KIND.rim, nx, ny, nz, v: 0, th: ang };
    }
    if (y < rimY) return null;
    const row = Math.min(rows - 1, Math.max(0, Math.floor(y)));
    const r = dx < 0 ? rl[row] : rr[row];
    if (Math.abs(dx) > r) return null;
    const xp = clamp(dx / Math.max(0.5, r), -1, 1);
    const v = (y - rimY) / bodyH;
    // Surface of revolution: radial / vertical from the profile's slope (y down).
    const sl = slope(row);
    const nr = 1 / Math.sqrt(1 + sl * sl);
    const nyDown = sl * nr;
    const zr = Math.sqrt(Math.max(0, 1 - xp * xp));
    let nx = xp * nr;
    let ny = -nyDown;
    let nz = zr * nr;
    const th = Math.asin(xp);
    // Carved flutes round the bowl: the normal swings along the circumference.
    if (v > 0.08 && v < 0.46) {
      const fade = smooth(0.08, 0.13, v) * (1 - smooth(0.4, 0.46, v));
      const fl = Math.sin(th * 11 + 0.4) * 0.42 * fade;
      nx += zr * fl;
      nz -= xp * fl;
    }
    // Incised bands: the normal tips up and down across each groove.
    for (const c of [0.065, 0.485, 0.565, 0.86]) {
      const d = (v - c) / 0.012;
      if (Math.abs(d) < 2.5) ny += -d * Math.exp(-d * d) * 0.5;
    }
    const n = Math.hypot(nx, ny, nz) || 1;
    return { kind: KIND.body, nx: nx / n, ny: ny / n, nz: nz / n, v, th };
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Coverage from a 2x2 supersample; the look from the centre.
      let cov = 0;
      for (const [ox, oy] of [
        [0.25, 0.25],
        [0.75, 0.25],
        [0.25, 0.75],
        [0.75, 0.75],
      ]) {
        if (sample(x + ox, y + oy)) cov++;
      }
      if (cov === 0) continue;
      const s = sample(x + 0.5, y + 0.5) ?? sample(x + 0.25, y + 0.25) ?? sample(x + 0.75, y + 0.75);
      if (!s) continue;
      const o = (y * w + x) * 4;
      // Old dark wood: vertical grain, blotches of wear and grime.
      const grain = valueNoise(s.th * 9 + 3, (y / bodyH) * 60, seed + 11);
      const blot = valueNoise(x * 0.09, y * 0.09, seed + 23);
      let shade = 0.78 + 0.32 * blot - 0.22 * Math.pow(grain, 3);
      if (s.kind === KIND.body && s.v > 0.08 && s.v < 0.46) {
        // Flute ridges are worn paler, their grooves hold grime.
        const ridge = Math.cos(s.th * 11 + 0.4);
        shade *= 0.84 + 0.26 * ridge;
      }
      if (s.kind === KIND.body) {
        for (const c of [0.065, 0.485, 0.565, 0.86]) if (Math.abs(s.v - c) < 0.009) shade *= 0.55;
      }
      if (s.kind === KIND.rim) shade *= 1.12; // the lip is handled smooth
      const fleck = valueNoise(x * 0.6, y * 0.6, seed + 31) > 0.86 ? 0.75 : 1;
      shade *= fleck;
      albedo[o] = clamp(Math.round(64 * shade), 0, 255);
      albedo[o + 1] = clamp(Math.round(50 * shade), 0, 255);
      albedo[o + 2] = clamp(Math.round(40 * shade), 0, 255);
      albedo[o + 3] = Math.round((cov / 4) * 255);
      normal[o] = Math.round((s.nx * 0.5 + 0.5) * 255);
      normal[o + 1] = Math.round((s.ny * 0.5 + 0.5) * 255);
      normal[o + 2] = Math.round((s.nz * 0.5 + 0.5) * 255);
      normal[o + 3] = s.kind;
    }
  }
  return { w, h, albedo, normal, rimY, rimRy };
}
