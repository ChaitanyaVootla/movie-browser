/**
 * A web strand's vibration as a string's standing waves: the sideways
 * displacement along the chord is y(s) = sum a_n sin(n pi s), s in 0..1, and
 * each mode is a damped oscillator at n times the fundamental. A pluck (the
 * strand pulled into a V and let go) is the V's sine series, so the release
 * shows what a real plucked cord shows: a kink running end to end, shrinking.
 *
 * Pure and exact: each mode is stepped with the closed-form solution of the
 * damped oscillator, so it is stable at any frame step (a 30 fps governor
 * frame included) and needs no substeps.
 */

/** Number of modes: enough for a sharp-ish kink, cheap to sum. */
export const MODE_COUNT = 10;

export interface Modes {
  /** Amplitude of each mode, px. */
  a: Float64Array;
  /** Its velocity, px/s. */
  v: Float64Array;
}

export function createModes(count = MODE_COUNT): Modes {
  return { a: new Float64Array(count), v: new Float64Array(count) };
}

/** The sine series of a V: 0 at both ends, `d` at s0 (0 < s0 < 1). Adds `scale` times it into `out`. */
export function addPluck(out: Float64Array, s0: number, d: number, scale = 1): void {
  const s = Math.min(0.97, Math.max(0.03, s0));
  const k = (2 * d) / (Math.PI * Math.PI * s * (1 - s));
  for (let i = 0; i < out.length; i++) {
    const n = i + 1;
    out[i] += (scale * k * Math.sin(n * Math.PI * s)) / (n * n);
  }
}

/** The sine series of a hanging parabola of depth `sag` (4 sag s (1 - s)). Adds `scale` times it into `out`. */
export function addSag(out: Float64Array, sag: number, scale = 1): void {
  for (let i = 0; i < out.length; i++) {
    const n = i + 1;
    if (n % 2 === 0) continue;
    out[i] += (scale * 32 * sag) / (n * n * n * Math.PI ** 3);
  }
}

/** The displacement at s (0..1). */
export function displacement(m: Modes, s: number): number {
  let y = 0;
  for (let i = 0; i < m.a.length; i++) y += m.a[i] * Math.sin((i + 1) * Math.PI * s);
  return y;
}

/** Decay rate of mode n (1-based) for a fundamental decay `gamma` (1/s): higher modes die faster. */
export function modeDamping(gamma: number, n: number): number {
  return gamma * (1 + 0.45 * (n - 1));
}

/**
 * Steps every mode by dt seconds, exactly: mode n rings at n * f1 Hz and decays at
 * `modeDamping(gamma, n)`.
 */
export function stepModes(m: Modes, dt: number, f1: number, gamma: number): void {
  for (let i = 0; i < m.a.length; i++) {
    const n = i + 1;
    const w0 = 2 * Math.PI * f1 * n;
    const g = Math.min(modeDamping(gamma, n), w0 * 0.95);
    const wd = Math.sqrt(w0 * w0 - g * g);
    const x0 = m.a[i];
    const v0 = m.v[i];
    const e = Math.exp(-g * dt);
    const c = Math.cos(wd * dt);
    const sn = Math.sin(wd * dt);
    const S = (v0 + g * x0) / wd;
    m.a[i] = e * (x0 * c + S * sn);
    m.v[i] = e * ((-g * x0 + wd * S) * c + (-g * S - wd * x0) * sn);
  }
}

/** A size of the motion left (px): the largest |amplitude| plus velocity over angular frequency. */
export function modesLevel(m: Modes, f1: number): number {
  let level = 0;
  for (let i = 0; i < m.a.length; i++) {
    const w = 2 * Math.PI * f1 * (i + 1);
    level = Math.max(level, Math.abs(m.a[i]) + Math.abs(m.v[i]) / w);
  }
  return level;
}

export function clearModes(m: Modes): void {
  m.a.fill(0);
  m.v.fill(0);
}
