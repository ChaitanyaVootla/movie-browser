/**
 * The Time-Turner's hourglass: its shape, where its sand lies for any tilt,
 * and how the sand runs through the neck. Pure (tested).
 *
 * Units are the pendant's: the outer ring's outer radius is 1. The glass runs
 * along its own +y axis; the neck is at the origin, the "upper" bulb is +y.
 *
 * Gravity is the whole point: whatever the inner ring does to the glass, the
 * sand lies level under world "up". `levelTable` precomputes, for every tilt of
 * the glass against gravity and every fill, the height of the sand's flat top
 * (a plane perpendicular to up); the shader discards sand above that plane.
 */

/** Half-length of the glass, neck to the inner face of an end cap. */
export const GLASS_H = 0.56;
/** Widest radius of a bulb (outside of the glass). */
export const BULB_R = 0.25;
/** Radius of the neck. */
export const NECK_R = 0.026;
/** The sand's shell sits this far inside the glass. */
export const SAND_INSET = 0.86;
/** Total sand, as a share of one bulb's volume. */
export const SAND_TOTAL = 0.62;
/**
 * Share of the sand per second that runs through the neck when the glass is upright:
 * one full run takes ~9 s, against a flip every 4.5 s, so both bulbs keep sand.
 */
export const FLOW_RATE = 1 / 9;
/** The run slows to a stop as the emptying bulb gets down to this share of the sand (a small pile stays). */
export const SAND_FLOOR = 0.14;

/** Outer radius of the glass at height y (|y| <= GLASS_H). */
export function glassRadius(y: number): number {
  const u = Math.min(1, Math.abs(y) / GLASS_H);
  return NECK_R + (BULB_R - NECK_R) * Math.sin(Math.PI * 0.92 * u) ** 0.75;
}

/** Radius of the sand's shell (inside the glass wall) at height y. */
export function sandRadius(y: number): number {
  return glassRadius(y) * SAND_INSET;
}

export const TILT_STEPS = 48;
export const FILL_STEPS = 32;

/** Seeded PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Sand-top heights for the upper bulb: `table[tilt * (FILL_STEPS + 1) + fill]`
 * is the plane offset d (sand is where dot(p, up) <= d) when the bulb's axis is
 * `tilt` radians off world up and the bulb holds `fill` of its own volume.
 * Built once from a cloud of points inside the bulb (axially symmetric, so only
 * the tilt matters).
 */
export function levelTable(samples = 3000, seed = 7): Float32Array {
  const next = rng(seed);
  const pts: { r: number; y: number; phi: number }[] = [];
  const top = GLASS_H * 0.985;
  while (pts.length < samples) {
    const y = next() * top;
    const rMax = BULB_R * SAND_INSET;
    const x = (next() * 2 - 1) * rMax;
    const z = (next() * 2 - 1) * rMax;
    const r = Math.hypot(x, z);
    if (r < sandRadius(y)) pts.push({ r, y, phi: Math.atan2(z, x) });
  }
  const table = new Float32Array((TILT_STEPS + 1) * (FILL_STEPS + 1));
  const h = new Float64Array(samples);
  for (let i = 0; i <= TILT_STEPS; i++) {
    const t = (i / TILT_STEPS) * Math.PI;
    const s = Math.sin(t);
    const c = Math.cos(t);
    for (let k = 0; k < samples; k++) {
      const p = pts[k];
      h[k] = p ? p.r * Math.cos(p.phi) * s + p.y * c : 0;
    }
    h.sort();
    for (let j = 0; j <= FILL_STEPS; j++) {
      const f = j / FILL_STEPS;
      let d: number;
      if (f <= 0) d = (h[0] ?? 0) - 0.02;
      else if (f >= 1) d = (h[samples - 1] ?? 0) + 0.02;
      else {
        const at = f * (samples - 1);
        const lo = Math.floor(at);
        const hi = Math.min(samples - 1, lo + 1);
        d = (h[lo] ?? 0) + ((h[hi] ?? 0) - (h[lo] ?? 0)) * (at - lo);
      }
      table[i * (FILL_STEPS + 1) + j] = d;
    }
  }
  return table;
}

function lookup(table: Float32Array, tilt: number, fill: number): number {
  const ti = (Math.min(Math.PI, Math.max(0, tilt)) / Math.PI) * TILT_STEPS;
  const fi = Math.min(1, Math.max(0, fill)) * FILL_STEPS;
  const t0 = Math.min(TILT_STEPS - 1, Math.floor(ti));
  const f0 = Math.min(FILL_STEPS - 1, Math.floor(fi));
  const tt = ti - t0;
  const ff = fi - f0;
  const W = FILL_STEPS + 1;
  const a = table[t0 * W + f0] ?? 0;
  const b = table[t0 * W + f0 + 1] ?? 0;
  const c = table[(t0 + 1) * W + f0] ?? 0;
  const d = table[(t0 + 1) * W + f0 + 1] ?? 0;
  return (a + (b - a) * ff) * (1 - tt) + (c + (d - c) * ff) * tt;
}

/**
 * The sand-top plane offsets of both bulbs, for `up` = world up in the glass's
 * own frame (unit) and `frac` = the share of the sand in the upper (+y) bulb.
 */
export function sandLevels(table: Float32Array, upY: number, frac: number): { top: number; bottom: number } {
  const tilt = Math.acos(Math.min(1, Math.max(-1, upY)));
  const topFill = SAND_TOTAL * Math.min(1, Math.max(0, frac));
  const bottomFill = SAND_TOTAL * (1 - Math.min(1, Math.max(0, frac)));
  // The lower bulb is the upper one mirrored through the neck: its heights are
  // the upper bulb's negated, so its sand top is the upper bulb's level for the
  // complementary fill, negated.
  return { top: lookup(table, tilt, topFill), bottom: -lookup(table, tilt, 1 - bottomFill) };
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * One step of the sand. `upY` = cos of the glass's tilt (world up · its +y),
 * `timeRate` = 1 forwards, negative when time runs backwards (the sand then
 * climbs from the lower bulb into the upper one). Returns the new share in the
 * upper bulb and the signed flow (share per second; + = falling toward the glass's
 * own -y, i.e. the upper bulb emptying).
 */
export function stepSand(frac: number, upY: number, timeRate: number, dt: number): { frac: number; flow: number } {
  const strength = smoothstep(0.3, 0.8, Math.abs(upY));
  if (strength <= 0) return { frac, flow: 0 };
  // +1: the +y bulb is the higher one, so forward time empties it.
  const higher = upY > 0 ? 1 : -1;
  let flow = FLOW_RATE * strength * timeRate * higher;
  // The bulb it runs from: the +y bulb when flow > 0. Near its last pile the thread thins out.
  const source = flow > 0 ? frac : 1 - frac;
  flow *= smoothstep(SAND_FLOOR, SAND_FLOOR + 0.16, source);
  if (flow === 0) flow = 0; // no -0
  const next = Math.min(1, Math.max(0, frac - flow * dt));
  return { frac: next, flow };
}

/**
 * How far the falling stream runs from the neck straight down (along -up, in
 * the glass's frame) before it meets the lower bulb's sand or its wall.
 */
export function streamLength(up: readonly [number, number, number], lowerLevel: number): number {
  // Points on the line are p = -t * up, so dot(p, up) = -t: the sand top is at t = -level.
  const toSand = Math.max(0, -lowerLevel);
  const steps = 40;
  const dir = up[1] >= 0 ? -1 : 1; // which half of the glass the line goes into
  let wall = 0;
  for (let i = 1; i <= steps; i++) {
    const t = (i / steps) * GLASS_H * 1.2;
    const x = -t * up[0];
    const y = -t * up[1];
    const z = -t * up[2];
    if (Math.sign(y) !== dir && Math.abs(y) > 1e-6) break;
    if (Math.abs(y) > GLASS_H * 0.98 || Math.hypot(x, z) > sandRadius(y)) break;
    wall = t;
  }
  return Math.min(toSand, wall);
}
