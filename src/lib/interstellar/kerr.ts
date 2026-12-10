/**
 * A spinning (Kerr) black hole in numbers, for the Interstellar science page:
 * where things sit, how slowly a clock on a circular orbit runs, and the shape
 * of the shadow. Pure, so the page and its tests share one set of figures.
 *
 * Units: G = c = 1 and the hole's mass M = 1, so lengths are in units of
 * GM/c² ("M"). The horizon of a NON-spinning hole is at 2 M; the page's model
 * measures in those horizon radii (r_s = 2 M).
 *
 * Formulas: Bardeen, Press and Teukolsky, Astrophysical Journal 178, 347 (1972)
 * for the orbits; Bardeen (1973) for the shadow, as used in James, von
 * Tunzelmann, Franklin and Thorne, Class. Quantum Grav. 32, 065001 (2015).
 */

/**
 * How far below the maximum the spin is: a/M = 1 - deficit. Given as the
 * deficit because Gargantua's (about 1.33e-14) cannot be told from 1 once it is
 * subtracted in double precision in the places that matter.
 */
export interface Spin {
  deficit: number;
}

export type SpinMode = "none" | "film" | "gargantua";

/**
 * The three spins the page shows.
 * - none: the page's live model (Schwarzschild).
 * - film: a/M = 0.6, the spin Nolan and Franklin chose for the images in the film.
 * - gargantua: about one part in a hundred trillion below the maximum, the spin
 *   Thorne needs for one hour on Miller's planet to be seven years on Earth.
 */
export const SPINS: Record<SpinMode, Spin> = {
  none: { deficit: 1 },
  film: { deficit: 0.4 },
  // Solved from the orbit formula below so the innermost stable orbit gives the
  // film's 61,362x (one hour for seven Julian years). Thorne rounds it to "one
  // part in 100 trillion".
  gargantua: { deficit: 1.33265e-14 },
};

const a = (spin: Spin) => 1 - spin.deficit;
/** 1 - a², without losing the deficit. */
const oneMinusA2 = (spin: Spin) => spin.deficit * (2 - spin.deficit);

/** Radius of the event horizon, M: 1 + sqrt(1 - a²). 2 with no spin, 1 at the maximum. */
export function horizonRadius(spin: Spin): number {
  return 1 + Math.sqrt(oneMinusA2(spin));
}

/**
 * Radius of the ergosphere's outer surface at polar angle `theta` (0 at the
 * pole), M: 1 + sqrt(1 - a² cos²θ). It touches the horizon at the poles and
 * reaches 2 M at the equator whatever the spin.
 */
export function ergosphereRadius(spin: Spin, theta: number): number {
  const c = Math.cos(theta);
  const s = a(spin);
  return 1 + Math.sqrt(Math.max(0, 1 - s * s * c * c));
}

/** Innermost stable circular orbit, prograde, M. 6 with no spin, 1 at the maximum. */
export function iscoRadius(spin: Spin): number {
  const s = a(spin);
  const z1 = 1 + Math.cbrt(oneMinusA2(spin)) * (Math.cbrt(1 + s) + Math.cbrt(spin.deficit));
  const z2 = Math.sqrt(3 * s * s + z1 * z1);
  return 3 + z2 - Math.sqrt((3 - z1) * (3 + z1 + 2 * z2));
}

/**
 * How many times slower a clock on a prograde circular orbit at radius `r` (M)
 * in the equatorial plane ticks than one far away:
 * (r^1.5 + a) / (r^0.75 sqrt(r^1.5 - 3 r^0.5 + 2a)).
 * The square root's argument is written as (x-1)²(x+2) - 2·deficit with
 * x = sqrt(r), which keeps its digits next to the horizon of a near-maximal
 * hole. Null where no circular orbit exists (inside the photon orbit).
 */
export function orbitSlowdownKerr(r: number, spin: Spin): number | null {
  const x = Math.sqrt(r);
  const under = (x - 1) * (x - 1) * (x + 2) - 2 * spin.deficit;
  if (!(under > 0)) return null;
  return (x * x * x + a(spin)) / (Math.pow(r, 0.75) * Math.sqrt(under));
}

/**
 * Where light that grazes radius `r` (M) on the side turning toward you ends up
 * on a distant, edge-on observer's sky: its impact parameter, M, for a prograde
 * ray in the equatorial plane with its closest approach at r:
 * (r sqrt(r² - 2r + a²) - 2a) / (r - 2). With no spin this is r / sqrt(1 - 2/r).
 */
export function progradeImpact(r: number, spin: Spin): number {
  const s = a(spin);
  if (Math.abs(r - 2) < 1e-6) return s > 0 ? s + 2 / s : Infinity; // the limit at r = 2
  return (r * Math.sqrt(Math.max(0, r * r - 2 * r + s * s)) - 2 * s) / (r - 2);
}

export interface ShadowRim {
  /** Points round the rim, [x, y] in M on the observer's sky; x grows to the right. */
  points: [number, number][];
  /** The rim's left and right ends on the equator, M. */
  left: number;
  right: number;
}

function bisect(f: (x: number) => number, lo: number, hi: number): number {
  let flo = f(lo);
  for (let i = 0; i < 80; i += 1) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if ((fm > 0) === (flo > 0)) {
      lo = mid;
      flo = fm;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) / 2;
}

const B_CRIT = Math.sqrt(27);

/**
 * The edge of the shadow for an observer far away in the equatorial plane. The
 * hole's near side turns toward the observer on the LEFT (as the page's disk
 * does), so the rim flattens on the left and bulges to the right. A circle of
 * radius sqrt(27) M with no spin; a D from -2 M to +7 M at the maximum.
 */
export function shadowRim(spin: Spin, steps = 96): ShadowRim {
  const s = Math.min(a(spin), 0.9999); // the rim's formulas divide by (r - 1) at a = 1
  if (s < 1e-6) {
    const points: [number, number][] = [];
    for (let i = 0; i < steps * 2; i += 1) {
      const t = (i / (steps * 2)) * Math.PI * 2;
      points.push([B_CRIT * Math.cos(t), B_CRIT * Math.sin(t)]);
    }
    return { points, left: -B_CRIT, right: B_CRIT };
  }
  // Spherical photon orbits run from the prograde to the retrograde circular
  // photon orbit: the two roots of r (r - 3)² = 4 a².
  const eta0 = (r: number) => 4 * s * s - r * (r - 3) * (r - 3);
  const r1 = bisect(eta0, 1, 3);
  const r2 = bisect(eta0, 3, 4);
  const xi = (r: number) => -(r * r * r - 3 * r * r + s * s * r + s * s) / (s * (r - 1));
  const eta = (r: number) => (r * r * r * eta0(r)) / (s * s * (r - 1) * (r - 1));
  const upper: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    // Bunch the samples toward both ends, where the rim turns fastest.
    const t = (1 - Math.cos((i / steps) * Math.PI)) / 2;
    const r = r1 + (r2 - r1) * t;
    upper.push([-xi(r), Math.sqrt(Math.max(0, eta(r)))]);
  }
  const lower = upper
    .slice(1, -1)
    .reverse()
    .map(([x, y]): [number, number] => [x, -y]);
  return { points: [...upper, ...lower], left: -xi(r1), right: -xi(r2) };
}

/* ───────────── Sizes in kilometres ───────────── */

/** GM/c² for one solar mass, km (half the Sun's Schwarzschild radius, 2.953 km). */
export const SOLAR_GRAVITATIONAL_RADIUS_KM = 1.4766;
/** The astronomical unit, km (IAU 2012, exact). */
export const AU_KM = 149_597_870.7;
/** The Sun's radius, km (IAU 2015 nominal). */
export const SUN_RADIUS_KM = 695_700;
/** Gargantua's mass in Suns, as Thorne takes it in The Science of Interstellar. */
export const GARGANTUA_SUNS = 1e8;

/** Horizon radius in km of a hole of `suns` solar masses with the given spin. */
export function horizonKm(suns: number, spin: Spin = SPINS.none): number {
  return horizonRadius(spin) * SOLAR_GRAVITATIONAL_RADIUS_KM * suns;
}

/**
 * A rough (Newtonian) size of the tide at the horizon of a non-spinning hole:
 * the difference in pull across a body `heightM` metres long, in units of
 * Earth's surface gravity: 2 G M h / r_s³ / g. It falls as 1 / M².
 */
export function horizonTideG(suns: number, heightM = 2): number {
  const GM_SUN = 1.32712440018e20; // m³/s², the Sun's GM
  const rs = 2 * SOLAR_GRAVITATIONAL_RADIUS_KM * 1000 * suns;
  return (2 * GM_SUN * suns * heightM) / (rs * rs * rs) / 9.80665;
}
